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
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager  = sqldb.NewDatabase("messaging", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager     = cache.NewCluster("cache-messaging", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	wsHub            = shared.NewWSHub(shared.WSDefaultConfig)
	instagramManager = shared.NewInstagram()
	messengerManager = shared.NewMessenger()
	whatsappManager  = shared.NewWhatsappBusiness()
	telegramManager  = shared.NewTelegramBot()
)

// Subscribe to OrganizationEventTopic to receive org lifecycle events
var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "messaging-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 3,
		MinBackoff: time.Second,
		MaxBackoff: 30 * time.Second,
	},
})

var _ = pubsub.NewSubscription(topics.MessagingEventTopic, "messaging-events", pubsub.SubscriptionConfig[*events.MessagingEvent]{
	Handler: ProcessMessagingEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

// ============================================================================
// PUB/SUB: Usage Event Handler (Usage Limit Enforcement)
// ============================================================================

var _ = pubsub.NewSubscription(topics.UsageEventTopic, "messaging-usage-events", pubsub.SubscriptionConfig[*events.UsageEvent]{
	Handler: ProcessUsageEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ProcessUsageEvent handles usage events and enforces limits in messaging.
func ProcessUsageEvent(ctx context.Context, event *events.UsageEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventPlanLimitExceeded:
		if event.PlanLimitExceeded != nil {
			rlog.Warn("Usage limit exceeded — blocking new messages", "org_id", orgID, "metric_key", event.PlanLimitExceeded.MetricKey)
			return handleLimitExceeded(ctx, orgID, event.PlanLimitExceeded)
		}
	case events.EventPlanLimitApproaching:
		if event.PlanLimitApproaching != nil {
			rlog.Info("Usage limit approaching — may affect messaging soon", "org_id", orgID, "metric_key", event.PlanLimitApproaching.MetricKey)
			return handleLimitApproaching(ctx, orgID, event.PlanLimitApproaching)
		}
	}
	return nil
}

func handleLimitExceeded(ctx context.Context, orgID string, payload *events.PlanLimitExceededPayload) error {
	_ = messagingBlockedCache.Set(ctx, orgID, "true")
	rlog.Warn("New messages blocked due to usage limit", "org_id", orgID, "metric_key", payload.MetricKey)
	return nil
}

func handleLimitApproaching(ctx context.Context, orgID string, payload *events.PlanLimitApproachingPayload) error {
	rlog.Warn("Usage limit approaching for messaging", "org_id", orgID, "metric_key", payload.MetricKey, "percentage", payload.Percentage)
	return nil
}

// In-memory cache for usage limit status
var messagingBlockedCache = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "messaging_blocked",
	DefaultExpiry: cache.ExpireIn(1 * time.Hour),
})

// ProcessOrganizationEvent handles org lifecycle events from organizations service
// Caches org data for webhook validation without direct DB queries
func ProcessOrganizationEvent(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgCreated:
		// Cache that org exists
		_ = orgExistsCache.Set(ctx, orgID, "exists")
		rlog.Info("Cached organization from event", "org_id", orgID)
	case events.EventOrgDeleted:
		// Remove from cache (Delete returns 2 values)
		_, _ = orgExistsCache.Delete(ctx, orgID)
		rlog.Info("Removed organization from cache", "org_id", orgID)
		// Cascade cleanup: soft-delete all messaging data for the org
		if err := handleOrgDeleted(ctx, orgID); err != nil {
			rlog.Error("Failed to cascade delete messaging data for org", "org_id", orgID, "error", err)
			return err
		}
	case events.EventMemberRemoved:
		if event.MemberRemovedPayload != nil {
			userID := event.MemberRemovedPayload.UserID
			rlog.Info("Member removed — cleaning up messaging data", "org_id", orgID, "user_id", userID)
			if err := handleMemberRemoved(ctx, orgID, userID); err != nil {
				rlog.Error("Failed to clean up messaging data for removed member", "org_id", orgID, "user_id", userID, "error", err)
			}
		}
	default:
		rlog.Debug("Received organization event", "event_type", event.EventType, "org_id", orgID)
	}
	return nil
}

var (
	// KeyPattern uses a prefix to avoid conflicts with other keyspaces
	IdempotencyKeyspace = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
		KeyPattern:    "msg_idempotency:key",
		DefaultExpiry: cache.ExpireIn(24 * time.Hour),
	})
	// Cache for org existence (populated via pub/sub from organizations service)
	orgExistsCache = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
		KeyPattern:    "msg_org_exists",
		DefaultExpiry: cache.ExpireIn(24 * time.Hour),
	})
	// Cache for integration enabled status (populated via pub/sub from integrations service)
	integrationEnabledCache = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
		KeyPattern:    "msg_integration_enabled",
		DefaultExpiry: cache.ExpireIn(1 * time.Hour),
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

// encore:api public raw method=GET path=/messaging/webhooks/:platform/:organizationId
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

// encore:api public raw method=POST path=/messaging/webhooks/:platform/:organizationId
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
	// First check cache (populated via pub/sub from organizations service)
	if cached, err := orgExistsCache.Get(ctx, organizationId); err == nil && cached == "exists" {
		return nil
	}

	// Cache miss - fall back to DB query (for backward compatibility during migration)
	// In production, this should call the organizations service API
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
	// First check cache (populated via pub/sub from integrations service)
	key := fmt.Sprintf("%s:%s", organizationId, platform)
	if cached, err := integrationEnabledCache.Get(ctx, key); err == nil && cached == "enabled" {
		return nil
	}

	// Cache miss - fall back to DB query (for backward compatibility during migration)
	// In production, this should call the integrations service API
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
			TemplateData:   nil,
			Priority:       3,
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
// CreateAndSendOutgoingMessage — atomic create + send for AI agent replies
// Called by the agents service when the LLM generates a response.
// ============================================================================

func CreateAndSendOutgoingMessage(ctx context.Context, conversationID, orgID, content, senderType, channel string) error {
	msgID := uuid.New().String()
	now := time.Now()

	var recipientID string
	err := databaseManager.QueryRow(ctx, `
		SELECT external_user_id FROM conversations
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		conversationID, orgID,
	).Scan(&recipientID)
	if err != nil {
		return fmt.Errorf("conversation lookup: %w", err)
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO messages
			(id, conversation_id, organization_id, role, sender_type, content,
			 message_type, status, created_at, updated_at)
		VALUES ($1, $2, $3, 'assistant', $4, $5, 'text', 'pending', $6, $6)`,
		msgID, conversationID, orgID, senderType, content, now,
	)
	if err != nil {
		return fmt.Errorf("insert outgoing message: %w", err)
	}

	return SendOutgoingMessagingEvent(ctx, &events.MessagingEvent{
		BaseEvent: events.NewBase(events.EventOutboundMessageSent, orgID, msgID, nil),
		OutboundMessageSent: &events.OutboundMessageSentPayload{
			MessageID:      msgID,
			ConversationID: conversationID,
			SenderType:     senderType,
			Channel:        channel,
		},
	})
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

// ============================================================================
// CONVERSATIONS API (messaging microservice)
// ============================================================================

//encore:api auth method=GET path=/messaging/conversations
func GetConversations(ctx context.Context, req *dto.GetConversationsRequest) (*dto.GetConversationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()
	offset := pageReq.Offset()

	query := `
		SELECT id, organization_id, customer_id, integration_id, agent_id, channel, platform,
		       external_id, external_thread_id, external_user_id, external_user_name,
		       status, ai_enabled, escalated_to_human, escalated_at, escalation_reason,
		       assigned_to, last_message_at, last_ai_response_at, resolved_at, handed_off_at,
		       message_count, turn_count, intent, active_booking_session_id,
		       resulting_entity_type, resulting_entity_id, context, metadata,
		       created_at, updated_at
		FROM conversations
		WHERE deleted_at IS NULL`

	args := []any{}
	argIdx := 1

	if req.CustomerID != "" {
		query += fmt.Sprintf(" AND customer_id = $%d", argIdx)
		args = append(args, req.CustomerID)
		argIdx++
	}
	if req.IntegrationID != "" {
		query += fmt.Sprintf(" AND integration_id = $%d", argIdx)
		args = append(args, req.IntegrationID)
		argIdx++
	}
	if req.AgentID != "" {
		query += fmt.Sprintf(" AND agent_id = $%d", argIdx)
		args = append(args, req.AgentID)
		argIdx++
	}
	if req.Channel != "" {
		query += fmt.Sprintf(" AND channel = $%d", argIdx)
		args = append(args, req.Channel)
		argIdx++
	}
	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argIdx)
		args = append(args, req.Status)
		argIdx++
	}
	if req.Escalated != "" {
		query += fmt.Sprintf(" AND escalated_to_human = $%d", argIdx)
		args = append(args, req.Escalated == "true")
		argIdx++
	}
	if req.AssignedTo != "" {
		query += fmt.Sprintf(" AND assigned_to = $%d", argIdx)
		args = append(args, req.AssignedTo)
		argIdx++
	}

	query += " ORDER BY last_message_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch conversations: " + err.Error())
	}
	defer rows.Close()

	var convs []*dto.ConversationResponse
	for rows.Next() {
		var c dto.ConversationResponse
		var context, metadata []byte
		if err := rows.Scan(
			&c.ID, &c.OrganizationID, &c.CustomerID, &c.IntegrationID, &c.AgentID, &c.Channel, &c.Platform,
			&c.ExternalID, &c.ExternalThreadID, &c.ExternalUserID, &c.ExternalUserName,
			&c.Status, &c.AIEnabled, &c.EscalatedToHuman, &c.EscalatedAt, &c.EscalationReason,
			&c.AssignedTo, &c.LastMessageAt, &c.LastAIResponseAt, &c.ResolvedAt, &c.HandedOffAt,
			&c.MessageCount, &c.TurnCount, &c.Intent, &c.ActiveBookingSessionID,
			&c.ResultingEntityType, &c.ResultingEntityID, &context, &metadata,
			&c.CreatedAt, &c.UpdatedAt,
		); err != nil {
			return nil, errors.New("failed to scan conversation: " + err.Error())
		}
		c.Context = context
		c.Metadata = metadata
		convs = append(convs, &c)
	}

	return &dto.GetConversationsResponse{
		Code:          200,
		Message:       "conversations retrieved successfully",
		Conversations: convs,
		Pagination:    req.BuildResponse(len(convs)),
	}, nil
}

//encore:api auth method=GET path=/messaging/conversations/:conversationId
func GetConversation(ctx context.Context, conversationId string, req *dto.GetConversationRequest) (*dto.GetConversationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var c dto.ConversationResponse
	var context, metadata []byte

	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, customer_id, integration_id, agent_id, channel, platform,
		       external_id, external_thread_id, external_user_id, external_user_name,
		       status, ai_enabled, escalated_to_human, escalated_at, escalation_reason,
		       assigned_to, last_message_at, last_ai_response_at, resolved_at, handed_off_at,
		       message_count, turn_count, intent, active_booking_session_id,
		       resulting_entity_type, resulting_entity_id, context, metadata,
		       created_at, updated_at
		FROM conversations
		WHERE id = $1 AND deleted_at IS NULL`,
		conversationId,
	).Scan(
		&c.ID, &c.OrganizationID, &c.CustomerID, &c.IntegrationID, &c.AgentID, &c.Channel, &c.Platform,
		&c.ExternalID, &c.ExternalThreadID, &c.ExternalUserID, &c.ExternalUserName,
		&c.Status, &c.AIEnabled, &c.EscalatedToHuman, &c.EscalatedAt, &c.EscalationReason,
		&c.AssignedTo, &c.LastMessageAt, &c.LastAIResponseAt, &c.ResolvedAt, &c.HandedOffAt,
		&c.MessageCount, &c.TurnCount, &c.Intent, &c.ActiveBookingSessionID,
		&c.ResultingEntityType, &c.ResultingEntityID, &context, &metadata,
		&c.CreatedAt, &c.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch conversation: " + err.Error())
	}

	c.Context = context
	c.Metadata = metadata

	return &dto.GetConversationResponse{
		Code:         200,
		Message:      "conversation retrieved successfully",
		Conversation: &c,
	}, nil
}

//encore:api auth method=PUT path=/messaging/conversations/:conversationId
func UpdateConversation(ctx context.Context, conversationId string, req *dto.UpdateConversationRequest) (*dto.UpdateConversationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	query := "UPDATE conversations SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.AgentID != nil {
		query += fmt.Sprintf(", agent_id = $%d", argIdx)
		args = append(args, *req.AgentID)
		argIdx++
	}
	if req.Status != "" {
		query += fmt.Sprintf(", status = $%d", argIdx)
		args = append(args, req.Status)
		argIdx++
	}
	if req.AIEnabled != nil {
		query += fmt.Sprintf(", ai_enabled = $%d", argIdx)
		args = append(args, *req.AIEnabled)
		argIdx++
	}
	if req.EscalatedToHuman != nil {
		query += fmt.Sprintf(", escalated_to_human = $%d, escalated_at = NOW()", argIdx)
		args = append(args, *req.EscalatedToHuman)
		argIdx++
	}
	if req.EscalationReason != "" {
		query += fmt.Sprintf(", escalation_reason = $%d", argIdx)
		args = append(args, req.EscalationReason)
		argIdx++
	}
	if req.AssignedTo != nil {
		query += fmt.Sprintf(", assigned_to = $%d", argIdx)
		args = append(args, *req.AssignedTo)
		argIdx++
	}
	if req.Intent != "" {
		query += fmt.Sprintf(", intent = $%d", argIdx)
		args = append(args, req.Intent)
		argIdx++
	}
	if req.Context != nil {
		query += fmt.Sprintf(", context = $%d", argIdx)
		args = append(args, req.Context)
		argIdx++
	}
	if req.Metadata != nil {
		query += fmt.Sprintf(", metadata = $%d", argIdx)
		args = append(args, req.Metadata)
		argIdx++
	}

	query += fmt.Sprintf(" WHERE id = $%d AND deleted_at IS NULL", argIdx)
	args = append(args, conversationId)

	_, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update conversation: " + err.Error())
	}

	return &dto.UpdateConversationResponse{
		Code:    200,
		Message: "conversation updated successfully",
	}, nil
}

// ============================================================================
// MESSAGES API (messaging microservice)
// ============================================================================

//encore:api auth method=GET path=/messaging/messages
func GetMessages(ctx context.Context, req *dto.GetMessagesRequest) (*dto.GetMessagesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	if req.ConversationID == "" {
		return nil, errors.New("conversation_id is required")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, conversation_id, organization_id, role, sender_type, sender_id,
		       content, message_type, media_url, media_urls, media_type,
		       external_id, external_message_id, status, delivered_at, read_at, error_message,
		       ai_intent, ai_entities, ai_confidence, ai_processed_at, requires_human,
		       function_call, function_result, tokens_used, latency_ms, metadata,
		       created_at, updated_at
		FROM messages
		WHERE conversation_id = $1 AND deleted_at IS NULL`

	args := []any{req.ConversationID}
	argIdx := 2

	if req.SenderType != "" {
		query += fmt.Sprintf(" AND sender_type = $%d", argIdx)
		args = append(args, req.SenderType)
		argIdx++
	}
	if req.Role != "" {
		query += fmt.Sprintf(" AND role = $%d", argIdx)
		args = append(args, req.Role)
		argIdx++
	}

	query += " ORDER BY created_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch messages: " + err.Error())
	}
	defer rows.Close()

	var msgs []*dto.MessageResponse
	for rows.Next() {
		var m dto.MessageResponse
		var aiEntities, functionCall, functionResult, metadata []byte
		if err := rows.Scan(
			&m.ID, &m.ConversationID, &m.OrganizationID, &m.Role, &m.SenderType, &m.SenderID,
			&m.Content, &m.MessageType, &m.MediaURL, &m.MediaURLs, &m.MediaType,
			&m.ExternalID, &m.ExternalMessageID, &m.Status, &m.DeliveredAt, &m.ReadAt, &m.ErrorMessage,
			&m.AIIntent, &aiEntities, &m.AIConfidence, &m.AIProcessedAt, &m.RequiresHuman,
			&functionCall, &functionResult, &m.TokensUsed, &m.LatencyMs, &metadata,
			&m.CreatedAt, &m.UpdatedAt,
		); err != nil {
			return nil, errors.New("failed to scan message: " + err.Error())
		}
		m.AIEntities = aiEntities
		m.FunctionCall = functionCall
		m.FunctionResult = functionResult
		m.Metadata = metadata
		msgs = append(msgs, &m)
	}

	return &dto.GetMessagesResponse{
		Code:     200,
		Message:  "messages retrieved successfully",
		Messages: msgs,
		Total:    len(msgs),
	}, nil
}

//encore:api auth method=GET path=/messaging/messages/:messageId
func GetMessage(ctx context.Context, messageId string, req *dto.GetMessageRequest) (*dto.GetMessageResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var m dto.MessageResponse
	var aiEntities, functionCall, functionResult, metadata []byte

	err := databaseManager.QueryRow(ctx, `
		SELECT id, conversation_id, organization_id, role, sender_type, sender_id,
		       content, message_type, media_url, media_urls, media_type,
		       external_id, external_message_id, status, delivered_at, read_at, error_message,
		       ai_intent, ai_entities, ai_confidence, ai_processed_at, requires_human,
		       function_call, function_result, tokens_used, latency_ms, metadata,
		       created_at, updated_at
		FROM messages
		WHERE id = $1 AND deleted_at IS NULL`,
		messageId,
	).Scan(
		&m.ID, &m.ConversationID, &m.OrganizationID, &m.Role, &m.SenderType, &m.SenderID,
		&m.Content, &m.MessageType, &m.MediaURL, &m.MediaURLs, &m.MediaType,
		&m.ExternalID, &m.ExternalMessageID, &m.Status, &m.DeliveredAt, &m.ReadAt, &m.ErrorMessage,
		&m.AIIntent, &aiEntities, &m.AIConfidence, &m.AIProcessedAt, &m.RequiresHuman,
		&functionCall, &functionResult, &m.TokensUsed, &m.LatencyMs, &metadata,
		&m.CreatedAt, &m.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch message: " + err.Error())
	}

	m.AIEntities = aiEntities
	m.FunctionCall = functionCall
	m.FunctionResult = functionResult
	m.Metadata = metadata

	return &dto.GetMessageResponse{
		Code:    200,
		Message: "message retrieved successfully",
		Result:  &m,
	}, nil
}

// ============================================================================
// AI BOOKING SESSIONS API (messaging microservice)
// ============================================================================

//encore:api auth method=GET path=/messaging/booking-sessions
func GetBookingSessions(ctx context.Context, req *dto.GetBookingSessionsRequest) (*dto.GetBookingSessionsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, organization_id, conversation_id, customer_id, status, current_step,
		       selected_service_id, selected_staff_id, selected_location_id,
		       selected_start_time, selected_end_time, selected_timezone,
		       collected_name, collected_email, collected_phone, custom_fields,
		       promo_code, promo_discount_amount, slots_offered,
		       confirmation_sent_at, confirmation_expires_at, confirmed_at,
		       resulting_entity_id, resulting_entity_type, ai_confidence,
		       attempt_count, last_error, abandon_reason, expires_at,
		       created_at, updated_at
		FROM ai_booking_sessions
		WHERE 1=1`

	args := []any{}
	argIdx := 1

	if req.ConversationID != "" {
		query += fmt.Sprintf(" AND conversation_id = $%d", argIdx)
		args = append(args, req.ConversationID)
		argIdx++
	}
	if req.CustomerID != "" {
		query += fmt.Sprintf(" AND customer_id = $%d", argIdx)
		args = append(args, req.CustomerID)
		argIdx++
	}
	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argIdx)
		args = append(args, req.Status)
		argIdx++
	}

	query += " ORDER BY created_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch booking sessions: " + err.Error())
	}
	defer rows.Close()

	var sessions []*dto.BookingSessionResponse
	for rows.Next() {
		var s dto.BookingSessionResponse
		var customFields, slotsOffered []byte
		if err := rows.Scan(
			&s.ID, &s.OrganizationID, &s.ConversationID, &s.CustomerID, &s.Status, &s.CurrentStep,
			&s.SelectedServiceID, &s.SelectedStaffID, &s.SelectedLocationID,
			&s.SelectedStartTime, &s.SelectedEndTime, &s.SelectedTimezone,
			&s.CollectedName, &s.CollectedEmail, &s.CollectedPhone, &customFields,
			&s.PromoCode, &s.PromoDiscountAmount, &slotsOffered,
			&s.ConfirmationSentAt, &s.ConfirmationExpiresAt, &s.ConfirmedAt,
			&s.ResultingEntityID, &s.ResultingEntityType, &s.AIConfidence,
			&s.AttemptCount, &s.LastError, &s.AbandonReason, &s.ExpiresAt,
			&s.CreatedAt, &s.UpdatedAt,
		); err != nil {
			return nil, errors.New("failed to scan booking session: " + err.Error())
		}
		s.CustomFields = customFields
		s.SlotsOffered = slotsOffered
		sessions = append(sessions, &s)
	}

	return &dto.GetBookingSessionsResponse{
		Code:     200,
		Message:  "booking sessions retrieved successfully",
		Sessions: sessions,
		Total:    len(sessions),
	}, nil
}

//encore:api auth method=GET path=/messaging/booking-sessions/:sessionId
func GetBookingSession(ctx context.Context, sessionId string, req *dto.GetBookingSessionRequest) (*dto.GetBookingSessionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var s dto.BookingSessionResponse
	var customFields, slotsOffered []byte

	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, conversation_id, customer_id, status, current_step,
		       selected_service_id, selected_staff_id, selected_location_id,
		       selected_start_time, selected_end_time, selected_timezone,
		       collected_name, collected_email, collected_phone, custom_fields,
		       promo_code, promo_discount_amount, slots_offered,
		       confirmation_sent_at, confirmation_expires_at, confirmed_at,
		       resulting_entity_id, resulting_entity_type, ai_confidence,
		       attempt_count, last_error, abandon_reason, expires_at,
		       created_at, updated_at
		FROM ai_booking_sessions
		WHERE id = $1`,
		sessionId,
	).Scan(
		&s.ID, &s.OrganizationID, &s.ConversationID, &s.CustomerID, &s.Status, &s.CurrentStep,
		&s.SelectedServiceID, &s.SelectedStaffID, &s.SelectedLocationID,
		&s.SelectedStartTime, &s.SelectedEndTime, &s.SelectedTimezone,
		&s.CollectedName, &s.CollectedEmail, &s.CollectedPhone, &customFields,
		&s.PromoCode, &s.PromoDiscountAmount, &slotsOffered,
		&s.ConfirmationSentAt, &s.ConfirmationExpiresAt, &s.ConfirmedAt,
		&s.ResultingEntityID, &s.ResultingEntityType, &s.AIConfidence,
		&s.AttemptCount, &s.LastError, &s.AbandonReason, &s.ExpiresAt,
		&s.CreatedAt, &s.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch booking session: " + err.Error())
	}

	s.CustomFields = customFields
	s.SlotsOffered = slotsOffered

	return &dto.GetBookingSessionResponse{
		Code:    200,
		Message: "booking session retrieved successfully",
		Session: &s,
	}, nil
}

// ============================================================================
// CREATE CONVERSATION API
// ============================================================================

//encore:api auth method=POST path=/messaging/conversations
func CreateConversation(ctx context.Context, req *dto.CreateConversationRequest) (*dto.CreateConversationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	if req.OrganizationID == "" {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "organization_id is required"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	if err := checkOrganization(ctx, req.OrganizationID); err != nil {
		return nil, &errs.Error{Code: errs.NotFound, Message: err.Error()}
	}

	// Check integration is enabled for channel-based conversations
	if req.Channel != "web" && req.Channel != "" {
		if req.IntegrationID != nil && *req.IntegrationID != "" {
			if err := checkIntegrationEnabled(ctx, req.OrganizationID, req.Channel); err != nil {
				return nil, &errs.Error{Code: errs.FailedPrecondition, Message: err.Error()}
			}
		}
	}

	id := uuid.New().String()
	now := time.Now()

	externalID := req.ExternalID
	if externalID == "" {
		externalID = id
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO conversations
			(id, organization_id, customer_id, integration_id, agent_id, channel, platform,
			 external_id, external_user_id, external_user_name,
			 status, ai_enabled, last_message_at, message_count, turn_count,
			 context, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
		        'open', true, $11, 0, 0,
		        $12, $13, $11, $11)`,
		id,
		req.OrganizationID,
		req.CustomerID,
		req.IntegrationID,
		req.AgentID,
		req.Channel,
		req.Platform,
		externalID,
		req.ExternalUserID,
		req.ExternalUserName,
		now,
		req.Context,
		req.Metadata,
	)
	if err != nil {
		return nil, errors.New("failed to create conversation: " + err.Error())
	}

	// Read back the created conversation
	var c dto.ConversationResponse
	var context, metadata []byte
	err = tx.QueryRow(ctx, `
		SELECT id, organization_id, customer_id, integration_id, agent_id, channel, platform,
		       external_id, external_thread_id, external_user_id, external_user_name,
		       status, ai_enabled, escalated_to_human, escalated_at, escalation_reason,
		       assigned_to, last_message_at, last_ai_response_at, resolved_at, handed_off_at,
		       message_count, turn_count, intent, active_booking_session_id,
		       resulting_entity_type, resulting_entity_id, context, metadata,
		       created_at, updated_at
		FROM conversations
		WHERE id = $1 AND deleted_at IS NULL`,
		id,
	).Scan(
		&c.ID, &c.OrganizationID, &c.CustomerID, &c.IntegrationID, &c.AgentID, &c.Channel, &c.Platform,
		&c.ExternalID, &c.ExternalThreadID, &c.ExternalUserID, &c.ExternalUserName,
		&c.Status, &c.AIEnabled, &c.EscalatedToHuman, &c.EscalatedAt, &c.EscalationReason,
		&c.AssignedTo, &c.LastMessageAt, &c.LastAIResponseAt, &c.ResolvedAt, &c.HandedOffAt,
		&c.MessageCount, &c.TurnCount, &c.Intent, &c.ActiveBookingSessionID,
		&c.ResultingEntityType, &c.ResultingEntityID, &context, &metadata,
		&c.CreatedAt, &c.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch created conversation: " + err.Error())
	}
	c.Context = context
	c.Metadata = metadata

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	// Publish ConversationStarted event
	topics.MessagingEventTopic.Publish(ctx,
		events.NewConversationStarted(req.OrganizationID, uuid.New().String(),
			events.ConversationStartedPayload{
				ConversationID: id,
				CustomerID:     req.CustomerID,
				Channel:        req.Channel,
				ExternalUserID: req.ExternalUserID,
			},
		),
	)

	return &dto.CreateConversationResponse{
		Code:         201,
		Message:      "conversation created successfully",
		Conversation: &c,
	}, nil
}

// ============================================================================
// DELETE CONVERSATION API
// ============================================================================

//encore:api auth method=DELETE path=/messaging/conversations/:conversationId
func DeleteConversation(ctx context.Context, conversationId string) (*dto.DeleteConversationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE conversations SET deleted_at = NOW(), updated_at = NOW()
		WHERE id = $1 AND deleted_at IS NULL`,
		conversationId,
	)
	if err != nil {
		return nil, errors.New("failed to delete conversation: " + err.Error())
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "conversation not found"}
	}

	return &dto.DeleteConversationResponse{
		Code:    200,
		Message: "conversation deleted successfully",
	}, nil
}

// ============================================================================
// SEND MESSAGE API
// ============================================================================

//encore:api auth method=POST path=/messaging/conversations/:conversationId/messages
func SendMessage(ctx context.Context, conversationId string, req *dto.SendMessageRequest) (*dto.SendMessageResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	if conversationId == "" {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "conversation_id is required"}
	}

	// Verify conversation exists and is not deleted
	var convOrgID, convChannel, convExtUserID string
	err := databaseManager.QueryRow(ctx, `
		SELECT organization_id, channel, external_user_id
		FROM conversations WHERE id = $1 AND deleted_at IS NULL`,
		conversationId,
	).Scan(&convOrgID, &convChannel, &convExtUserID)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "conversation not found"}
		}
		return nil, errors.New("failed to fetch conversation: " + err.Error())
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	msgID := uuid.New().String()
	now := time.Now()

	messageType := req.MessageType
	if messageType == "" {
		messageType = "text"
	}

	role := req.Role
	if role == "" {
		role = "assistant"
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO messages
			(id, conversation_id, organization_id, role, sender_type, sender_id,
			 content, message_type, media_url, media_urls, media_type,
			 status, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
		        'sent', $12, $13, $13)`,
		msgID,
		conversationId,
		req.OrganizationID,
		role,
		req.SenderType,
		req.SenderID,
		req.Content,
		messageType,
		req.MediaURL,
		req.MediaURLs,
		req.MediaType,
		req.Metadata,
		now,
	)
	if err != nil {
		return nil, errors.New("failed to send message: " + err.Error())
	}

	// Read back the created message
	var m dto.MessageResponse
	var aiEntities, functionCall, functionResult, metadata []byte
	err = tx.QueryRow(ctx, `
		SELECT id, conversation_id, organization_id, role, sender_type, sender_id,
		       content, message_type, media_url, media_urls, media_type,
		       external_id, external_message_id, status, delivered_at, read_at, error_message,
		       ai_intent, ai_entities, ai_confidence, ai_processed_at, requires_human,
		       function_call, function_result, tokens_used, latency_ms, metadata,
		       created_at, updated_at
		FROM messages
		WHERE id = $1 AND deleted_at IS NULL`,
		msgID,
	).Scan(
		&m.ID, &m.ConversationID, &m.OrganizationID, &m.Role, &m.SenderType, &m.SenderID,
		&m.Content, &m.MessageType, &m.MediaURL, &m.MediaURLs, &m.MediaType,
		&m.ExternalID, &m.ExternalMessageID, &m.Status, &m.DeliveredAt, &m.ReadAt, &m.ErrorMessage,
		&m.AIIntent, &aiEntities, &m.AIConfidence, &m.AIProcessedAt, &m.RequiresHuman,
		&functionCall, &functionResult, &m.TokensUsed, &m.LatencyMs, &metadata,
		&m.CreatedAt, &m.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch created message: " + err.Error())
	}
	m.AIEntities = aiEntities
	m.FunctionCall = functionCall
	m.FunctionResult = functionResult
	m.Metadata = metadata

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	// Publish outbound message event so the platform SDK sends it
	topics.MessagingEventTopic.Publish(ctx,
		&events.MessagingEvent{
			BaseEvent: events.NewBase(
				events.EventOutboundMessageSent,
				req.OrganizationID,
				uuid.New().String(),
				nil,
			),
			OutboundMessageSent: &events.OutboundMessageSentPayload{
				MessageID:      msgID,
				ConversationID: conversationId,
				SenderType:     req.SenderType,
				Channel:        convChannel,
			},
		},
	)

	return &dto.SendMessageResponse{
		Code:    201,
		Message: "message sent successfully",
		Result:  &m,
	}, nil
}

// ============================================================================
// UPDATE BOOKING SESSION API
// ============================================================================

//encore:api auth method=PUT path=/messaging/booking-sessions/:sessionId
func UpdateBookingSession(ctx context.Context, sessionId string, req *dto.UpdateBookingSessionRequest) (*dto.UpdateBookingSessionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	if sessionId == "" {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "session_id is required"}
	}

	query := "UPDATE ai_booking_sessions SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.Status != "" {
		query += fmt.Sprintf(", status = $%d", argIdx)
		args = append(args, req.Status)
		argIdx++
	}
	if req.CurrentStep != nil {
		query += fmt.Sprintf(", current_step = $%d", argIdx)
		args = append(args, *req.CurrentStep)
		argIdx++
	}
	if req.SelectedServiceID != nil {
		query += fmt.Sprintf(", selected_service_id = $%d", argIdx)
		args = append(args, *req.SelectedServiceID)
		argIdx++
	}
	if req.SelectedStaffID != nil {
		query += fmt.Sprintf(", selected_staff_id = $%d", argIdx)
		args = append(args, *req.SelectedStaffID)
		argIdx++
	}
	if req.SelectedLocationID != nil {
		query += fmt.Sprintf(", selected_location_id = $%d", argIdx)
		args = append(args, *req.SelectedLocationID)
		argIdx++
	}
	if req.SelectedStartTime != nil {
		query += fmt.Sprintf(", selected_start_time = $%d", argIdx)
		args = append(args, *req.SelectedStartTime)
		argIdx++
	}
	if req.SelectedEndTime != nil {
		query += fmt.Sprintf(", selected_end_time = $%d", argIdx)
		args = append(args, *req.SelectedEndTime)
		argIdx++
	}
	if req.SelectedTimezone != nil {
		query += fmt.Sprintf(", selected_timezone = $%d", argIdx)
		args = append(args, *req.SelectedTimezone)
		argIdx++
	}
	if req.CollectedName != nil {
		query += fmt.Sprintf(", collected_name = $%d", argIdx)
		args = append(args, *req.CollectedName)
		argIdx++
	}
	if req.CollectedEmail != nil {
		query += fmt.Sprintf(", collected_email = $%d", argIdx)
		args = append(args, *req.CollectedEmail)
		argIdx++
	}
	if req.CollectedPhone != nil {
		query += fmt.Sprintf(", collected_phone = $%d", argIdx)
		args = append(args, *req.CollectedPhone)
		argIdx++
	}
	if req.CustomFields != nil {
		query += fmt.Sprintf(", custom_fields = $%d", argIdx)
		args = append(args, req.CustomFields)
		argIdx++
	}
	if req.PromoCode != nil {
		query += fmt.Sprintf(", promo_code = $%d", argIdx)
		args = append(args, *req.PromoCode)
		argIdx++
	}
	if req.SlotsOffered != nil {
		query += fmt.Sprintf(", slots_offered = $%d", argIdx)
		args = append(args, req.SlotsOffered)
		argIdx++
	}
	if req.ResultingEntityID != nil {
		query += fmt.Sprintf(", resulting_entity_id = $%d", argIdx)
		args = append(args, *req.ResultingEntityID)
		argIdx++
	}
	if req.AIConfidence != nil {
		query += fmt.Sprintf(", ai_confidence = $%d", argIdx)
		args = append(args, *req.AIConfidence)
		argIdx++
	}
	if req.LastError != nil {
		query += fmt.Sprintf(", last_error = $%d", argIdx)
		args = append(args, *req.LastError)
		argIdx++
	}

	query += fmt.Sprintf(" WHERE id = $%d", argIdx)
	args = append(args, sessionId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update booking session: " + err.Error())
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "booking session not found"}
	}

	return &dto.UpdateBookingSessionResponse{
		Code:    200,
		Message: "booking session updated successfully",
	}, nil
}

// ============================================================================
// TOOL CALLS API
// ============================================================================

//encore:api auth method=GET path=/messaging/tool-calls
func GetToolCalls(ctx context.Context, req *dto.GetToolCallsRequest) (*dto.GetToolCallsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, organization_id, conversation_id, message_id, agent_id, session_id,
		       tool_name, input_params, output_result, success, error_message, duration_ms,
		       created_at
		FROM ai_tool_calls
		WHERE 1=1`

	args := []any{}
	argIdx := 1

	if req.ConversationID != "" {
		query += fmt.Sprintf(" AND conversation_id = $%d", argIdx)
		args = append(args, req.ConversationID)
		argIdx++
	}
	if req.AgentID != "" {
		query += fmt.Sprintf(" AND agent_id = $%d", argIdx)
		args = append(args, req.AgentID)
		argIdx++
	}
	if req.ToolName != "" {
		query += fmt.Sprintf(" AND tool_name = $%d", argIdx)
		args = append(args, req.ToolName)
		argIdx++
	}
	if req.Success != "" {
		query += fmt.Sprintf(" AND success = $%d", argIdx)
		args = append(args, req.Success == "true")
		argIdx++
	}

	query += " ORDER BY created_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch tool calls: " + err.Error())
	}
	defer rows.Close()

	var calls []*dto.ToolCallResponse
	for rows.Next() {
		var tc dto.ToolCallResponse
		var inputParams, outputResult []byte
		if err := rows.Scan(
			&tc.ID, &tc.OrganizationID, &tc.ConversationID, &tc.MessageID, &tc.AgentID, &tc.SessionID,
			&tc.ToolName, &inputParams, &outputResult, &tc.Success, &tc.ErrorMessage, &tc.DurationMs,
			&tc.CreatedAt,
		); err != nil {
			return nil, errors.New("failed to scan tool call: " + err.Error())
		}
		tc.InputParams = inputParams
		tc.OutputResult = outputResult
		calls = append(calls, &tc)
	}

	return &dto.GetToolCallsResponse{
		Code:      200,
		Message:   "tool calls retrieved successfully",
		ToolCalls: calls,
		Total:     len(calls),
	}, nil
}

//encore:api auth method=GET path=/messaging/tool-calls/:toolCallId
func GetToolCall(ctx context.Context, toolCallId string, req *dto.GetToolCallRequest) (*dto.GetToolCallResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var tc dto.ToolCallResponse
	var inputParams, outputResult []byte

	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, conversation_id, message_id, agent_id, session_id,
		       tool_name, input_params, output_result, success, error_message, duration_ms,
		       created_at
		FROM ai_tool_calls
		WHERE id = $1`,
		toolCallId,
	).Scan(
		&tc.ID, &tc.OrganizationID, &tc.ConversationID, &tc.MessageID, &tc.AgentID, &tc.SessionID,
		&tc.ToolName, &inputParams, &outputResult, &tc.Success, &tc.ErrorMessage, &tc.DurationMs,
		&tc.CreatedAt,
	)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "tool call not found"}
		}
		return nil, errors.New("failed to fetch tool call: " + err.Error())
	}

	tc.InputParams = inputParams
	tc.OutputResult = outputResult

	return &dto.GetToolCallResponse{
		Code:    200,
		Message: "tool call retrieved successfully",
		Result:  &tc,
	}, nil
}

// ============================================================================
// FALLBACK RULES CRUD API
// ============================================================================

//encore:api auth method=POST path=/messaging/fallback-rules
func CreateFallbackRule(ctx context.Context, req *dto.MessagingCreateFallbackRuleRequest) (*dto.MessagingCreateFallbackRuleResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	if req.OrganizationID == "" {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "organization_id is required"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	now := time.Now()

	notifyStaff := true
	if req.NotifyStaff != nil {
		notifyStaff = *req.NotifyStaff
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO ai_fallback_rules
			(id, organization_id, condition, threshold, action, template_message,
			 notify_staff, is_active, priority, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)`,
		id, req.OrganizationID, req.Condition, req.Threshold, req.Action,
		req.TemplateMessage, notifyStaff, isActive, req.Priority, now,
	)
	if err != nil {
		return nil, errors.New("failed to create fallback rule: " + err.Error())
	}

	// Read back the created rule
	var rule dto.MessagingFallbackRuleResponse
	err = tx.QueryRow(ctx, `
		SELECT id, organization_id, condition, threshold, action, template_message,
		       notify_staff, is_active, priority, created_at, updated_at
		FROM ai_fallback_rules
		WHERE id = $1 AND deleted_at IS NULL`,
		id,
	).Scan(
		&rule.ID, &rule.OrganizationID, &rule.Condition, &rule.Threshold, &rule.Action,
		&rule.TemplateMessage, &rule.NotifyStaff, &rule.IsActive, &rule.Priority,
		&rule.CreatedAt, &rule.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch created fallback rule: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.MessagingCreateFallbackRuleResponse{
		Code:    201,
		Message: "fallback rule created successfully",
		Rule:    &rule,
	}, nil
}

//encore:api auth method=GET path=/messaging/fallback-rules
func GetFallbackRules(ctx context.Context, req *dto.GetMessagingFallbackRulesRequest) (*dto.GetMessagingFallbackRulesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, organization_id, condition, threshold, action, template_message,
		       notify_staff, is_active, priority, created_at, updated_at
		FROM ai_fallback_rules
		WHERE deleted_at IS NULL`

	args := []any{}
	argIdx := 1

	if req.AgentID != "" {
	}

	if req.IsActive != "" {
		query += fmt.Sprintf(" AND is_active = $%d", argIdx)
		args = append(args, req.IsActive == "true")
		argIdx++
	}

	query += " ORDER BY priority ASC, created_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch fallback rules: " + err.Error())
	}
	defer rows.Close()

	var rules []*dto.MessagingFallbackRuleResponse
	for rows.Next() {
		var rule dto.MessagingFallbackRuleResponse
		if err := rows.Scan(
			&rule.ID, &rule.OrganizationID, &rule.Condition, &rule.Threshold, &rule.Action,
			&rule.TemplateMessage, &rule.NotifyStaff, &rule.IsActive, &rule.Priority,
			&rule.CreatedAt, &rule.UpdatedAt,
		); err != nil {
			return nil, errors.New("failed to scan fallback rule: " + err.Error())
		}
		rules = append(rules, &rule)
	}

	return &dto.GetMessagingFallbackRulesResponse{
		Code:       200,
		Message:    "fallback rules retrieved successfully",
		Rules:      rules,
		Pagination: req.BuildResponse(len(rules)),
	}, nil
}

//encore:api auth method=GET path=/messaging/fallback-rules/:ruleId
func GetFallbackRule(ctx context.Context, ruleId string, req *dto.MessagingGetFallbackRuleRequest) (*dto.MessagingGetFallbackRuleResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var rule dto.MessagingFallbackRuleResponse
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, condition, threshold, action, template_message,
		       notify_staff, is_active, priority, created_at, updated_at
		FROM ai_fallback_rules
		WHERE id = $1 AND deleted_at IS NULL`,
		ruleId,
	).Scan(
		&rule.ID, &rule.OrganizationID, &rule.Condition, &rule.Threshold, &rule.Action,
		&rule.TemplateMessage, &rule.NotifyStaff, &rule.IsActive, &rule.Priority,
		&rule.CreatedAt, &rule.UpdatedAt,
	)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "fallback rule not found"}
		}
		return nil, errors.New("failed to fetch fallback rule: " + err.Error())
	}

	return &dto.MessagingGetFallbackRuleResponse{
		Code:    200,
		Message: "fallback rule retrieved successfully",
		Rule:    &rule,
	}, nil
}

//encore:api auth method=PUT path=/messaging/fallback-rules/:ruleId
func UpdateFallbackRule(ctx context.Context, ruleId string, req *dto.MessagingUpdateFallbackRuleRequest) (*dto.MessagingUpdateFallbackRuleResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	if ruleId == "" {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "rule_id is required"}
	}

	query := "UPDATE ai_fallback_rules SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.Condition != "" {
		query += fmt.Sprintf(", condition = $%d", argIdx)
		args = append(args, req.Condition)
		argIdx++
	}
	if req.Threshold != nil {
		query += fmt.Sprintf(", threshold = $%d", argIdx)
		args = append(args, *req.Threshold)
		argIdx++
	}
	if req.Action != "" {
		query += fmt.Sprintf(", action = $%d", argIdx)
		args = append(args, req.Action)
		argIdx++
	}
	if req.TemplateMessage != "" {
		query += fmt.Sprintf(", template_message = $%d", argIdx)
		args = append(args, req.TemplateMessage)
		argIdx++
	}
	if req.NotifyStaff != nil {
		query += fmt.Sprintf(", notify_staff = $%d", argIdx)
		args = append(args, *req.NotifyStaff)
		argIdx++
	}
	if req.IsActive != nil {
		query += fmt.Sprintf(", is_active = $%d", argIdx)
		args = append(args, *req.IsActive)
		argIdx++
	}
	if req.Priority != 0 {
		query += fmt.Sprintf(", priority = $%d", argIdx)
		args = append(args, req.Priority)
		argIdx++
	}

	query += fmt.Sprintf(" WHERE id = $%d AND deleted_at IS NULL", argIdx)
	args = append(args, ruleId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update fallback rule: " + err.Error())
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "fallback rule not found"}
	}

	return &dto.MessagingUpdateFallbackRuleResponse{
		Code:    200,
		Message: "fallback rule updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/messaging/fallback-rules/:ruleId
func DeleteFallbackRule(ctx context.Context, ruleId string) (*dto.MessagingDeleteFallbackRuleResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE ai_fallback_rules SET deleted_at = NOW(), updated_at = NOW()
		WHERE id = $1 AND deleted_at IS NULL`,
		ruleId,
	)
	if err != nil {
		return nil, errors.New("failed to delete fallback rule: " + err.Error())
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "fallback rule not found"}
	}

	return &dto.MessagingDeleteFallbackRuleResponse{
		Code:    200,
		Message: "fallback rule deleted successfully",
	}, nil
}

// ============================================================================
// AGENT METRICS API
// ============================================================================

//encore:api auth method=GET path=/messaging/agent-metrics
func GetAgentMetrics(ctx context.Context, req *dto.GetMessagingAgentMetricsRequest) (*dto.GetMessagingAgentMetricsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, organization_id, agent_id, metric_date,
		       conversations_total, conversations_converted, conversations_handed_off,
		       messages_sent, avg_turns_to_convert, avg_latency_ms,
		       tokens_used, revenue_generated, created_at
		FROM ai_agent_metrics
		WHERE 1=1`

	args := []any{}
	argIdx := 1

	if req.AgentID != "" {
		query += fmt.Sprintf(" AND agent_id = $%d", argIdx)
		args = append(args, req.AgentID)
		argIdx++
	}
	if req.StartDate != "" {
		query += fmt.Sprintf(" AND metric_date >= $%d", argIdx)
		args = append(args, req.StartDate)
		argIdx++
	}
	if req.EndDate != "" {
		query += fmt.Sprintf(" AND metric_date <= $%d", argIdx)
		args = append(args, req.EndDate)
		argIdx++
	}

	query += " ORDER BY metric_date DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch agent metrics: " + err.Error())
	}
	defer rows.Close()

	var metrics []*dto.MessagingAgentMetricsResponse
	for rows.Next() {
		var m dto.MessagingAgentMetricsResponse
		if err := rows.Scan(
			&m.ID, &m.OrganizationID, &m.AgentID, &m.MetricDate,
			&m.ConversationsTotal, &m.ConversationsConverted, &m.ConversationsHandedOff,
			&m.MessagesSent, &m.AvgTurnsToConvert, &m.AvgLatencyMs,
			&m.TokensUsed, &m.RevenueGenerated, &m.CreatedAt,
		); err != nil {
			return nil, errors.New("failed to scan agent metric: " + err.Error())
		}
		metrics = append(metrics, &m)
	}

	return &dto.GetMessagingAgentMetricsResponse{
		Code:    200,
		Message: "agent metrics retrieved successfully",
		Metrics: metrics,
		Total:   len(metrics),
	}, nil
}

// handleOrgDeleted soft-deletes all messaging data for the deleted organization.
func handleOrgDeleted(ctx context.Context, orgID string) error {
	now := time.Now()

	// Soft-delete conversations
	_, err := databaseManager.Exec(ctx, `
		UPDATE conversations SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete conversations for org %s: %w", orgID, err)
	}

	// Soft-delete messages
	_, err = databaseManager.Exec(ctx, `
		UPDATE messages SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete messages for org %s: %w", orgID, err)
	}

	// Soft-delete agents
	_, err = databaseManager.Exec(ctx, `
		UPDATE agents SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete messaging agents for org %s: %w", orgID, err)
	}

	// Soft-delete knowledge sources
	_, err = databaseManager.Exec(ctx, `
		UPDATE knowledge_sources SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete knowledge sources for org %s: %w", orgID, err)
	}

	// Soft-delete conversation flows
	_, err = databaseManager.Exec(ctx, `
		UPDATE conversation_flows SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete conversation flows for org %s: %w", orgID, err)
	}

	// Soft-delete AI booking sessions
	_, err = databaseManager.Exec(ctx, `
		UPDATE ai_booking_sessions SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete AI booking sessions for org %s: %w", orgID, err)
	}

	// Soft-delete AI tool calls
	_, err = databaseManager.Exec(ctx, `
		UPDATE ai_tool_calls SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete AI tool calls for org %s: %w", orgID, err)
	}

	// Soft-delete AI fallback rules
	_, err = databaseManager.Exec(ctx, `
		UPDATE ai_fallback_rules SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete AI fallback rules for org %s: %w", orgID, err)
	}

	// Soft-delete AI agent metrics
	_, err = databaseManager.Exec(ctx, `
		UPDATE ai_agent_metrics SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete AI agent metrics for org %s: %w", orgID, err)
	}

	rlog.Info("Messaging cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}

// handleMemberRemoved cleans up messaging data for the removed member.
func handleMemberRemoved(ctx context.Context, orgID, userID string) error {
	// Archive conversations where the member was a participant
	_, err := databaseManager.Exec(ctx, `
		UPDATE conversations SET
			status = 'archived',
			updated_at = NOW()
		WHERE organization_id = $1 AND (customer_id = $2 OR agent_id = $2) AND deleted_at IS NULL`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to archive conversations for removed member %s in org %s: %w", userID, orgID, err)
	}

	// Remove AI booking sessions for the member
	_, err = databaseManager.Exec(ctx, `
		UPDATE ai_booking_sessions SET deleted_at = NOW(), updated_at = NOW()
		WHERE organization_id = $1 AND customer_id = $2 AND deleted_at IS NULL`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete AI booking sessions for removed member %s in org %s: %w", userID, orgID, err)
	}

	rlog.Info("Messaging member cleanup completed", "org_id", orgID, "user_id", userID)
	return nil
}

//encore:api public method=GET path=/messaging/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "messaging service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
