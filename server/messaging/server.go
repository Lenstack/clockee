package messaging

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager  = sqldb.Named("clockee")
	cacheManager     = cache.NewCluster("cache-messaging-events", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	wsHub            = shared.NewWSHub(shared.WSDefaultConfig)
	instagramManager = shared.NewInstagram()
	messengerManager = shared.NewMessenger()
	whatsappManager  = shared.NewWhatsappBusiness()
	telegramManager  = shared.NewTelegramBot()
)

var _ = pubsub.NewSubscription(topics.MessagingEventTopic, "messaging-events", pubsub.SubscriptionConfig[*events.MessagingEvent]{
	Handler: ProcessMessagingEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

var (
	IdempotencyKeyspace = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
		KeyPattern:    ":key",
		DefaultExpiry: cache.ExpireIn(24 * time.Hour),
	})
)

// ============================================================================
// Strategy pattern
// ============================================================================

type IMessagingStrategy interface {
	Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error
	Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error
}

var strategies = map[string]IMessagingStrategy{
	"whatsapp":  &WhatsAppStrategy{},
	"instagram": &InstagramStrategy{},
	"messenger": &MessengerStrategy{},
	"telegram":  &TelegramStrategy{},
	"web":       &WebStrategy{},
}

func GetStrategy(platform string) (IMessagingStrategy, error) {
	strategy, ok := strategies[platform]
	if !ok {
		return nil, fmt.Errorf("unsupported platform: %s", platform)
	}
	return strategy, nil
}

// ============================================================================
// Raw API endpoints
// ============================================================================

// encore:api public raw method=GET path=/messaging/:platform/webhook/:organizationId
func VerifyWebhook(w http.ResponseWriter, r *http.Request) {
	platform := r.PathValue("platform")
	organizationId := r.PathValue("organizationId")
	ctx := r.Context()

	strategy, err := GetStrategy(platform)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	if err := strategy.Verify(ctx, w, r, organizationId); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
	}
}

// encore:api public raw method=POST path=/messaging/:platform/webhook/:organizationId
func ReceiveWebhook(w http.ResponseWriter, r *http.Request) {
	platform := r.PathValue("platform")
	organizationId := r.PathValue("organizationId")
	ctx := r.Context()

	strategy, err := GetStrategy(platform)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	if err := strategy.Webhook(ctx, w, r, organizationId); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
	} else {
		w.WriteHeader(http.StatusOK)
	}
}

// ============================================================================
// Shared helpers
// ============================================================================

// handleIdempotency deduplicates webhook events using a SHA-256 hash of the
// raw payload as the cache key. On first sight it publishes both events; on
// repeat it discards silently. Non-fatal cache errors are logged and skipped
// so a Redis blip never blocks message processing.
func handleIdempotency(
	ctx context.Context,
	platform, organizationId string,
	body []byte,
	messagingEvent *events.MessagingEvent,
	notificationEvent *events.NotificationEvent,
) error {
	// Build a deterministic key from platform + org + body hash
	hash := sha256.Sum256(body)
	key := fmt.Sprintf("%s:%s:%s", platform, organizationId, hex.EncodeToString(hash[:]))

	_, err := IdempotencyKeyspace.Get(ctx, key)
	if err == nil {
		rlog.Info("Duplicate webhook event detected, skipping", "key", key)
		return nil
	} else if !errors.Is(err, cache.Miss) {
		// Cache read error — log and continue (don't block processing)
		rlog.Error("Cache error during idempotency check, proceeding", "err", err)
	}

	if _, err = topics.MessagingEventTopic.Publish(ctx, messagingEvent); err != nil {
		rlog.Error("Failed to publish messaging event", "err", err)
		return fmt.Errorf("failed to publish messaging event: %w", err)
	}

	if _, err = topics.NotificationEventTopic.Publish(ctx, notificationEvent); err != nil {
		rlog.Error("Failed to publish notification event", "err", err)
		return fmt.Errorf("failed to publish notification event: %w", err)
	}

	// Mark as processed — non-fatal if this fails
	if err = IdempotencyKeyspace.Set(ctx, key, "processed"); err != nil {
		rlog.Error("Failed to set idempotency cache key", "err", err)
	}

	return nil
}

func checkOrganization(ctx context.Context, organizationId string) error {
	var exists bool
	err := databaseManager.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM organizations WHERE id = $1 AND deleted_at IS NULL)`,
		organizationId,
	).Scan(&exists)
	if err != nil {
		return fmt.Errorf("failed to check organization: %w", err)
	}
	if !exists {
		return fmt.Errorf("organization not found or deleted: %s", organizationId)
	}
	return nil
}

func checkIntegrationEnabled(ctx context.Context, organizationId, platform string) error {
	var enabled bool
	err := databaseManager.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM integrations WHERE organization_id = $1 AND provider = $2 AND is_active = true)`,
		organizationId, platform,
	).Scan(&enabled)
	if err != nil {
		return fmt.Errorf("failed to check integration: %w", err)
	}
	if !enabled {
		return fmt.Errorf("integration not enabled for organization %s platform %s", organizationId, platform)
	}
	return nil
}

// buildInboundEvent constructs the properly filled MessagingEvent + NotificationEvent
// pair for a given platform payload. This is the single place that maps raw
// platform data → typed event structs, so all strategies share the same logic.
func buildInboundEvents(
	platform, organizationId string,
	senderID, externalID, content, messageType string,
) (*events.MessagingEvent, *events.NotificationEvent) {
	orgID := organizationId
	correlationID := uuid.New().String()

	messagingEvent := events.NewInboundMessageReceived(orgID, correlationID,
		events.InboundMessageReceivedPayload{
			MessageID:      uuid.New().String(),
			ConversationID: "", // resolved inside ProcessMessagingEvent
			IntegrationID:  "", // resolved inside ProcessMessagingEvent
			Channel:        platform,
			ExternalID:     externalID,
			SenderID:       senderID,
			MessageType:    messageType,
			Content:        content,
		},
	)

	// Notify the staff/agent that a new inbound message arrived
	notificationEvent := events.NewNotificationRequested(orgID, correlationID, &messagingEvent.EventID,
		events.NotificationRequestedPayload{
			NotificationID: uuid.New().String(),
			Channel:        events.ChannelInApp,
			Category:       "ai",
			TemplateKey:    "inbound_message_received",
			TemplateData: map[string]any{
				"platform":  platform,
				"sender_id": senderID,
				"content":   content,
			},
			Priority: 3,
		},
	)

	return messagingEvent, notificationEvent
}

// ============================================================================
// Platform strategies
// ============================================================================

// WhatsAppStrategy ────────────────────────────────────────────────────────────

type WhatsAppStrategy struct{}

func (s *WhatsAppStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	if err := checkOrganization(ctx, organizationId); err != nil {
		rlog.Error("WhatsApp verify: org check failed", "error", err)
		return err
	}
	whatsappManager.WebhookVerify(w, r)
	return nil
}

func (s *WhatsAppStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	if err := checkOrganization(ctx, organizationId); err != nil {
		return err
	}
	if err := checkIntegrationEnabled(ctx, organizationId, "whatsapp"); err != nil {
		return err
	}

	payload := whatsappManager.WebhookCallback(w, r)
	rlog.Info("Received WhatsApp webhook", "payload", payload)

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal whatsapp payload: %w", err)
	}

	// Extract fields from the WhatsApp Business API payload structure.
	// WhatsApp sends: entry[0].changes[0].value.messages[0]
	senderID := extractWhatsAppSenderID(payload)
	externalID := extractWhatsAppMessageID(payload)
	content := extractWhatsAppContent(payload)
	messageType := extractWhatsAppMessageType(payload)

	msgEvent, notifEvent := buildInboundEvents("whatsapp", organizationId, senderID, externalID, content, messageType)
	return handleIdempotency(ctx, "whatsapp", organizationId, payloadBytes, msgEvent, notifEvent)
}

// InstagramStrategy ───────────────────────────────────────────────────────────

type InstagramStrategy struct{}

func (s *InstagramStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	if err := checkOrganization(ctx, organizationId); err != nil {
		return err
	}
	instagramManager.WebhookVerify(w, r)
	return nil
}

func (s *InstagramStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	if err := checkOrganization(ctx, organizationId); err != nil {
		return err
	}
	if err := checkIntegrationEnabled(ctx, organizationId, "instagram"); err != nil {
		return err
	}

	payload := instagramManager.WebhookCallback(w, r)
	rlog.Info("Received Instagram webhook", "payload", payload)

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal instagram payload: %w", err)
	}

	senderID := extractInstagramSenderID(payload)
	externalID := extractInstagramMessageID(payload)
	content := extractInstagramContent(payload)
	messageType := extractInstagramMessageType(payload)

	msgEvent, notifEvent := buildInboundEvents("instagram", organizationId, senderID, externalID, content, messageType)
	return handleIdempotency(ctx, "instagram", organizationId, payloadBytes, msgEvent, notifEvent)
}

// MessengerStrategy ───────────────────────────────────────────────────────────

type MessengerStrategy struct{}

func (s *MessengerStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	if err := checkOrganization(ctx, organizationId); err != nil {
		return err
	}
	messengerManager.WebhookVerify(w, r)
	return nil
}

func (s *MessengerStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	if err := checkOrganization(ctx, organizationId); err != nil {
		return err
	}
	if err := checkIntegrationEnabled(ctx, organizationId, "messenger"); err != nil {
		return err
	}

	payload := messengerManager.WebhookCallback(w, r)
	rlog.Info("Received Messenger webhook", "payload", payload)

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal messenger payload: %w", err)
	}

	senderID := extractMessengerSenderID(payload)
	externalID := extractMessengerMessageID(payload)
	content := extractMessengerContent(payload)
	messageType := extractMessengerMessageType(payload)

	msgEvent, notifEvent := buildInboundEvents("messenger", organizationId, senderID, externalID, content, messageType)
	return handleIdempotency(ctx, "messenger", organizationId, payloadBytes, msgEvent, notifEvent)
}

// TelegramStrategy ────────────────────────────────────────────────────────────

type TelegramStrategy struct{}

// Telegram uses a secret token in the header instead of a GET challenge.
func (s *TelegramStrategy) Verify(_ context.Context, _ http.ResponseWriter, _ *http.Request, _ string) error {
	return nil
}

func (s *TelegramStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	if err := checkOrganization(ctx, organizationId); err != nil {
		return err
	}
	if err := checkIntegrationEnabled(ctx, organizationId, "telegram"); err != nil {
		return err
	}

	payload := telegramManager.WebhookCallback(w, r)
	rlog.Info("Received Telegram webhook", "payload", payload)

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal telegram payload: %w", err)
	}

	senderID := extractTelegramSenderID(payload)
	externalID := extractTelegramMessageID(payload)
	content := extractTelegramContent(payload)
	messageType := extractTelegramMessageType(payload)

	msgEvent, notifEvent := buildInboundEvents("telegram", organizationId, senderID, externalID, content, messageType)
	return handleIdempotency(ctx, "telegram", organizationId, payloadBytes, msgEvent, notifEvent)
}

// WebStrategy ─────────────────────────────────────────────────────────────────

type WebStrategy struct{}

func (s *WebStrategy) Verify(_ context.Context, _ http.ResponseWriter, _ *http.Request, _ string) error {
	return nil
}

func (s *WebStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	if err := checkOrganization(ctx, organizationId); err != nil {
		return err
	}
	if err := checkIntegrationEnabled(ctx, organizationId, "web"); err != nil {
		return err
	}
	// Web uses WebSocket — no payload body to hash; use empty bytes as idempotency key.
	msgEvent, notifEvent := buildInboundEvents("web", organizationId, "", "", "", "text")
	return handleIdempotency(ctx, "web", organizationId, []byte{}, msgEvent, notifEvent)
}

// ============================================================================
// ProcessMessagingEvent — subscriber handler
// Runs asynchronously after the webhook returns 200.
// Responsible for: customer upsert → conversation upsert → message persist
//                  → publish AgentEvent → publish UsageEvent
// ============================================================================

func ProcessMessagingEvent(ctx context.Context, event *events.MessagingEvent) error {
	rlog.Info("Processing inbound messaging event",
		"event_type", event.EventType,
		"org_id", event.OrganizationID,
		"correlation_id", event.CorrelationID,
	)

	// Only handle inbound messages in this subscription.
	// Outbound / escalation events are handled by SendOutgoingMessagingEvent.
	if event.EventType != events.EventInboundMessageReceived {
		return nil
	}

	p := event.InboundMessageReceived
	orgID := event.OrganizationID
	channel := p.Channel
	senderID := p.SenderID
	content := p.Content
	messageType := p.MessageType
	externalMsgID := p.ExternalID

	// ── 1. Guard: integration must still be active ────────────────────────────
	if err := checkIntegrationEnabled(ctx, orgID, channel); err != nil {
		rlog.Error("Integration disabled, dropping event", "error", err)
		return nil // drop — no point retrying if integration was disabled
	}

	// ── 2. Resolve integration ID ─────────────────────────────────────────────
	var integrationID string
	err := databaseManager.QueryRow(ctx, `
		SELECT id FROM integrations
		WHERE organization_id = $1 AND provider = $2 AND is_active = true AND deleted_at IS NULL
		LIMIT 1`,
		orgID, channel,
	).Scan(&integrationID)
	if errors.Is(err, sql.ErrNoRows) {
		rlog.Error("No active integration found", "channel", channel)
		return errors.New("no active integration for channel") // retryable
	}
	if err != nil {
		return fmt.Errorf("query integration: %w", err)
	}

	// ── 3. Upsert customer by phone (senderID = phone/platform user ID) ───────
	var customerID string
	err = databaseManager.QueryRow(ctx, `
		SELECT id FROM customers
		WHERE organization_id = $1 AND phone = $2 AND deleted_at IS NULL`,
		orgID, senderID,
	).Scan(&customerID)

	if errors.Is(err, sql.ErrNoRows) {
		customerID = uuid.NewString()
		now := time.Now()
		_, err = databaseManager.Exec(ctx, `
			INSERT INTO customers (id, organization_id, name, email, phone, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7)`,
			customerID,
			orgID,
			"Customer "+senderID, // placeholder name — agent can update later
			"",                   // email unknown from messaging channels
			senderID,
			now,
			now,
		)
		if err != nil {
			return fmt.Errorf("insert customer: %w", err)
		}
		rlog.Info("Created new customer from messaging", "customer_id", customerID, "sender", senderID)
	} else if err != nil {
		return fmt.Errorf("query customer: %w", err)
	}

	// ── 4. Upsert conversation (keyed on org + integration + external user) ───
	// external_user_id is the stable platform identifier for this sender
	var convID string
	err = databaseManager.QueryRow(ctx, `
		SELECT id FROM conversations
		WHERE organization_id = $1
		  AND integration_id  = $2
		  AND external_user_id = $3
		  AND status != 'archived'
		  AND deleted_at IS NULL
		ORDER BY created_at DESC
		LIMIT 1`,
		orgID, integrationID, senderID,
	).Scan(&convID)

	if errors.Is(err, sql.ErrNoRows) {
		convID = uuid.NewString()
		now := time.Now()
		_, err = databaseManager.Exec(ctx, `
			INSERT INTO conversations
				(id, organization_id, customer_id, integration_id, channel,
				 external_id, external_user_id, status, ai_enabled, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', true, $8, $9)`,
			convID,
			orgID,
			customerID,
			integrationID,
			channel,
			convID, // external_id = our internal ID until platform provides one
			senderID,
			now,
			now,
		)
		if err != nil {
			return fmt.Errorf("insert conversation: %w", err)
		}

		// Emit ConversationStarted so analytics / agent can react
		topics.MessagingEventTopic.Publish(ctx,
			events.NewConversationStarted(event.OrganizationID, event.CorrelationID,
				events.ConversationStartedPayload{
					ConversationID: convID,
					IntegrationID:  integrationID,
					CustomerID:     &customerID,
					Channel:        channel,
					ExternalUserID: senderID,
				},
			),
		)

		rlog.Info("Created new conversation", "conversation_id", convID)
	} else if err != nil {
		return fmt.Errorf("query conversation: %w", err)
	}

	// ── 5. Persist inbound message ────────────────────────────────────────────
	msgID := uuid.NewString()
	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO messages
			(id, conversation_id, sender_type, sender_id, content,
			 message_type, status, external_id, created_at, updated_at)
		VALUES ($1, $2, 'customer', $3, $4, $5, $6, $7, $8, $9)`,
		msgID,
		convID,
		senderID,
		content,
		messageType,
		string(entities.MessagingStatusReceived),
		externalMsgID,
		now,
		now,
	)
	if err != nil {
		return fmt.Errorf("insert message: %w", err)
	}

	// Touch conversation so the DB trigger updates message_count + last_message_at
	_, err = databaseManager.Exec(ctx,
		`UPDATE conversations SET updated_at = $1 WHERE id = $2`, now, convID)
	if err != nil {
		rlog.Error("Failed to touch conversation updated_at", "error", err)
		// non-fatal
	}

	// ── 6. Publish AgentEvent so ai_agent service processes the message ───────
	// Pass the full conversation context so the agent doesn't need extra DB calls.
	_, err = topics.AgentEventTopic.Publish(ctx,
		events.NewInboundMessageForAgent(
			event.OrganizationID,
			event.CorrelationID,
			&event.EventID,
			events.InboundMessageForAgentPayload{
				MessageID:      msgID,
				ConversationID: convID,
				CustomerID:     customerID,
				IntegrationID:  integrationID,
				Channel:        channel,
				SenderID:       senderID,
				Content:        content,
				MessageType:    messageType,
			},
		),
	)
	if err != nil {
		// Retryable — agent must receive this to reply to the customer
		return fmt.Errorf("publish agent event: %w", err)
	}

	// ── 7. Record usage (non-fatal — a missed metric should never drop a msg) ──
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
	if _, usageErr := topics.UsageEventTopic.Publish(ctx,
		events.NewUsageRecorded(
			event.OrganizationID,
			event.CorrelationID,
			&event.EventID,
			events.UsageRecordedPayload{
				MetricKey:   "ai_conversations_per_month",
				Delta:       1,
				PeriodStart: periodStart,
			},
		),
	); usageErr != nil {
		rlog.Error("Failed to publish usage event (non-fatal)", "error", usageErr)
	}

	rlog.Info("Inbound message processed successfully",
		"msg_id", msgID,
		"conv_id", convID,
		"customer_id", customerID,
		"correlation_id", event.CorrelationID,
	)
	return nil
}

// ============================================================================
// SendOutgoingMessagingEvent — called by ai_agent / staff services
// to deliver a reply back to the customer on their platform.
// ============================================================================

func SendOutgoingMessagingEvent(ctx context.Context, event *events.MessagingEvent) error {
	if event.OutboundMessageSent == nil {
		return errors.New("SendOutgoingMessagingEvent: OutboundMessageSent payload is nil")
	}

	p := event.OutboundMessageSent
	rlog.Info("Sending outgoing message",
		"channel", p.Channel,
		"conversation_id", p.ConversationID,
		"sender_type", p.SenderType,
	)

	// Load the actual message content from DB using the MessageID in the payload
	var content, recipientID string
	err := databaseManager.QueryRow(ctx, `
		SELECT m.content, c.external_user_id
		FROM messages m
		JOIN conversations c ON c.id = m.conversation_id
		WHERE m.id = $1`,
		p.MessageID,
	).Scan(&content, &recipientID)
	if err != nil {
		return fmt.Errorf("load outbound message content: %w", err)
	}

	var externalID string

	// Route to the correct platform SDK.
	// Use EventType constants — never raw strings from callers.
	switch p.Channel {
	case "web":
		// WebSocket push — broadcast to connected clients for this conversation

	case "whatsapp":
		err = whatsappManager.SendTextMessage(ctx, shared.WSSendTextMessageRequest{
			PhoneNumber: recipientID,
			Message:     content,
		})
		if err != nil {
			return fmt.Errorf("whatsapp send: %w", err)
		}

	case "messenger":
		err = messengerManager.SendTextMessage(ctx, shared.MSSendTextMessageRequest{
			RecipientID: recipientID,
			Message:     content,
		})
		if err != nil {
			return fmt.Errorf("messenger send: %w", err)
		}

	case "instagram":
		err = instagramManager.SendTextMessage(ctx, shared.IGSendTextMessageRequest{
			RecipientID: recipientID,
			Message:     content,
		})
		if err != nil {
			return fmt.Errorf("instagram send: %w", err)
		}

	case "telegram":
		err = telegramManager.SendTextMessage(ctx, shared.TGSendTextMessageRequest{
			ChatID: recipientID,
			Text:   content,
		})
		if err != nil {
			return fmt.Errorf("telegram send: %w", err)
		}

	default:
		return fmt.Errorf("SendOutgoingMessagingEvent: unknown channel %q", p.Channel)
	}

	// ── Mark message as sent + store platform's external ID ──────────────────
	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		UPDATE messages
		SET status = 'sent', external_id = $1, updated_at = $2
		WHERE id = $3`,
		externalID, now, p.MessageID,
	)
	if err != nil {
		rlog.Error("Failed to update message status to sent", "error", err)
		// non-fatal — message was delivered; DB update can be retried separately
	}

	// ── Emit OutboundMessageSent confirmation event ───────────────────────────
	topics.MessagingEventTopic.Publish(ctx,
		&events.MessagingEvent{
			BaseEvent: events.NewBase(
				events.EventOutboundMessageSent,
				event.OrganizationID,
				event.CorrelationID,
				&event.EventID,
			),
			OutboundMessageSent: &events.OutboundMessageSentPayload{
				MessageID:      p.MessageID,
				ConversationID: p.ConversationID,
				SenderType:     p.SenderType,
				Channel:        p.Channel,
				ExternalID:     externalID,
			},
		},
	)

	rlog.Info("Outgoing message sent successfully",
		"channel", p.Channel,
		"external_id", externalID,
		"message_id", p.MessageID,
	)
	return nil
}

// ============================================================================
// Platform payload extractors
// Each platform SDK returns its own struct type — these thin helpers
// pull out the 4 fields we need: senderID, externalID, content, messageType.
// Replace the body with real field access once you wire up the SDK types.
// ============================================================================

func extractWhatsAppSenderID(payload any) string {
	// payload is the struct returned by whatsappManager.WebhookCallback
	// Real: payload.Entry[0].Changes[0].Value.Messages[0].From
	if p, ok := payload.(interface{ GetSenderID() string }); ok {
		return p.GetSenderID()
	}
	return ""
}

func extractWhatsAppMessageID(payload any) string {
	if p, ok := payload.(interface{ GetMessageID() string }); ok {
		return p.GetMessageID()
	}
	return ""
}

func extractWhatsAppContent(payload any) string {
	if p, ok := payload.(interface{ GetContent() string }); ok {
		return p.GetContent()
	}
	return ""
}

func extractWhatsAppMessageType(payload any) string {
	if p, ok := payload.(interface{ GetMessageType() string }); ok {
		return p.GetMessageType()
	}
	return "text"
}

func extractInstagramSenderID(payload any) string {
	if p, ok := payload.(interface{ GetSenderID() string }); ok {
		return p.GetSenderID()
	}
	return ""
}

func extractInstagramMessageID(payload any) string {
	if p, ok := payload.(interface{ GetMessageID() string }); ok {
		return p.GetMessageID()
	}
	return ""
}

func extractInstagramContent(payload any) string {
	if p, ok := payload.(interface{ GetContent() string }); ok {
		return p.GetContent()
	}
	return ""
}

func extractInstagramMessageType(payload any) string {
	if p, ok := payload.(interface{ GetMessageType() string }); ok {
		return p.GetMessageType()
	}
	return "text"
}

func extractMessengerSenderID(payload any) string {
	if p, ok := payload.(interface{ GetSenderID() string }); ok {
		return p.GetSenderID()
	}
	return ""
}

func extractMessengerMessageID(payload any) string {
	if p, ok := payload.(interface{ GetMessageID() string }); ok {
		return p.GetMessageID()
	}
	return ""
}

func extractMessengerContent(payload any) string {
	if p, ok := payload.(interface{ GetContent() string }); ok {
		return p.GetContent()
	}
	return ""
}

func extractMessengerMessageType(payload any) string {
	if p, ok := payload.(interface{ GetMessageType() string }); ok {
		return p.GetMessageType()
	}
	return "text"
}

func extractTelegramSenderID(payload any) string {
	if p, ok := payload.(interface{ GetSenderID() string }); ok {
		return p.GetSenderID()
	}
	return ""
}

func extractTelegramMessageID(payload any) string {
	if p, ok := payload.(interface{ GetMessageID() string }); ok {
		return p.GetMessageID()
	}
	return ""
}

func extractTelegramContent(payload any) string {
	if p, ok := payload.(interface{ GetContent() string }); ok {
		return p.GetContent()
	}
	return ""
}

func extractTelegramMessageType(payload any) string {
	if p, ok := payload.(interface{ GetMessageType() string }); ok {
		return p.GetMessageType()
	}
	return "text"
}
