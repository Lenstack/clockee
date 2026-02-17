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
	"encore.dev/beta/auth"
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

var _ = pubsub.NewSubscription(shared.OutgoingMessagingEventManager, "outgoing-messaging-events", pubsub.SubscriptionConfig[*entities.OutgoingMessagingEvent]{
	Handler: SendOutgoingMessagingEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

var _ = pubsub.NewSubscription(shared.IncomingMessagingEventManager, "incoming-messaging-events", pubsub.SubscriptionConfig[*entities.IncomingMessagingEvent]{
	Handler: ProcessIncomingMessagingEvent,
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

// Helper function to check and set idempotency
func handleIdempotency(ctx context.Context, platform, organizationId string, body []byte, messagingEvent *entities.IncomingMessagingEvent, notificationEvent *entities.IncomingNotificationEvent) error {
	hash := sha256.Sum256(body)
	key := fmt.Sprintf("%s:%s:%s", platform, organizationId, hex.EncodeToString(hash[:]))

	_, err := IdempotencyKeyspace.Get(ctx, key)
	if err == nil {
		rlog.Info("Duplicate webhook event detected", "key", key)
		return nil // Already processed
	} else if err != cache.Miss {
		rlog.Error("Cache error during idempotency check", "err", err)
		// Proceed anyway
	}

	_, err = shared.IncomingMessagingEventManager.Publish(ctx, messagingEvent)
	if err != nil {
		rlog.Error("Failed to publish event", "err", err)
		return fmt.Errorf("failed to publish event: %w", err)
	}

	_, err = shared.IncomingNotificationEventManager.Publish(ctx, notificationEvent)
	if err != nil {
		rlog.Error("Failed to publish event", "err", err)
		return fmt.Errorf("failed to publish event: %w", err)
	}

	err = IdempotencyKeyspace.Set(ctx, key, "processed")
	if err != nil {
		rlog.Error("Failed to set idempotency cache", "err", err)
		// Non-fatal, proceed
	}

	return nil
}

// Helper function to check organization
func checkOrganization(ctx context.Context, organizationId string) error {
	var exists bool
	err := databaseManager.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM organizations WHERE id = $1 AND deleted_at IS NULL)", organizationId).Scan(&exists)
	if err != nil {
		return fmt.Errorf("failed to check organization: %w", err)
	}
	if !exists {
		return fmt.Errorf("organization not found or deleted: %s", organizationId)
	}
	return nil
}

// Helper function to check integration enabled
func checkIntegrationEnabled(ctx context.Context, organizationId string, platform string) error {
	var enabled bool
	err := databaseManager.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM integrations WHERE organization_id = $1 AND provider = $2 AND is_active = true)", organizationId, platform).Scan(&enabled)
	if err != nil {
		return fmt.Errorf("failed to check integration: %w", err)
	}
	if !enabled {
		return fmt.Errorf("integration not enabled for organization: %s", organizationId)
	}
	return nil
}

// WhatsAppStrategy implements the MessagingStrategy interface for WhatsApp.
type WhatsAppStrategy struct{}

func (s *WhatsAppStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	err := checkOrganization(ctx, organizationId)
	if err != nil {
		rlog.Error("Failed to verify organization", "error", err)
		return err
	}
	whatsappManager.WebhookVerify(w, r)
	return nil
}

func (s *WhatsAppStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	err := checkOrganization(ctx, organizationId)
	if err != nil {
		rlog.Error("Failed to verify organization", "error", err)
		return err
	}
	err = checkIntegrationEnabled(ctx, organizationId, "whatsapp")
	if err != nil {
		rlog.Error("Integration not enabled", "error", err)
		return err
	}
	whatsappWebhookPayload := whatsappManager.WebhookCallback(w, r)
	rlog.Info("Received WhatsApp webhook payload", "payload", whatsappWebhookPayload)

	payloadBytes, err := json.Marshal(whatsappWebhookPayload)
	if err != nil {
		rlog.Error("Failed to marshal payload", "err", err)
		return err
	}

	messagingEvent := &entities.IncomingMessagingEvent{
		MessagingEventBase: entities.MessagingEventBase{
			Id:   uuid.NewString(),
			Type: entities.IncomingEventType,
			Message: entities.Messaging{
				Id: uuid.NewString(),
				Metadata: entities.MessagingMetadata{
					OrganizationId: organizationId,
					Channel:        entities.MessagingChannelWhatsApp,
					SenderType:     entities.CustomerSenderType,
					SenderId:       whatsappWebhookPayload.Entry[0].Changes[0].Value.Metadata.PhoneNumberID,
				},
				Content: entities.MessagingPayload{
					Text:     whatsappWebhookPayload.Entry[0].Changes[0].Value.Messages[0].Text.Body,
					ImageUrl: whatsappWebhookPayload.Entry[0].Changes[0].Value.Messages[0].Image.Link,
					AudioUrl: whatsappWebhookPayload.Entry[0].Changes[0].Value.Messages[0].Audio.Link,
					FileUrl:  whatsappWebhookPayload.Entry[0].Changes[0].Value.Messages[0].Document.Link,
					Raw:      payloadBytes,
				},
				MessageType: "text",
				Status:      entities.MessagingStatusReceived,
				CreatedAt:   shared.PtrTime(time.Now()),
			},
			Status:    entities.MessagingStatusReceived,
			CreatedAt: shared.PtrTime(time.Now()),
		},
	}

	notificationEvent := &entities.IncomingNotificationEvent{
		OrganizationId: organizationId,
		Category:       "system",
		Title:          "New WhatsApp message",
		Message:        "You have a new message on WhatsApp",
		Data:           payloadBytes,
		CreatedAt:      shared.PtrTime(time.Now()),
		UpdatedAt:      shared.PtrTime(time.Now()),
	}

	return handleIdempotency(ctx, "whatsapp", organizationId, payloadBytes, messagingEvent, notificationEvent)
}

// InstagramStrategy implements the MessagingStrategy interface for Instagram.
type InstagramStrategy struct{}

func (s *InstagramStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	err := checkOrganization(ctx, organizationId)
	if err != nil {
		rlog.Error("Failed to verify organization", "error", err)
		return err
	}
	instagramManager.WebhookVerify(w, r)
	return nil
}

func (s *InstagramStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	err := checkOrganization(ctx, organizationId)
	if err != nil {
		rlog.Error("Failed to verify organization", "error", err)
		return err
	}
	err = checkIntegrationEnabled(ctx, organizationId, "instagram")
	if err != nil {
		rlog.Error("Integration not enabled", "error", err)
		return err
	}
	instagramWebhookPayload := instagramManager.WebhookCallback(w, r)
	rlog.Info("Received Instagram webhook payload", "payload", instagramWebhookPayload)

	payloadBytes, err := json.Marshal(instagramWebhookPayload)
	if err != nil {
		rlog.Error("Failed to marshal payload", "err", err)
		return err
	}
	messagingEvent := &entities.IncomingMessagingEvent{
		MessagingEventBase: entities.MessagingEventBase{
			Id:   uuid.NewString(),
			Type: entities.IncomingEventType,
			Message: entities.Messaging{
				Id: uuid.NewString(),
				Metadata: entities.MessagingMetadata{
					OrganizationId: organizationId,
					Channel:        entities.MessagingChannelInstagram,
					SenderType:     entities.CustomerSenderType,
					SenderId:       instagramWebhookPayload.Entry[0].Messaging[0].Sender.ID,
				},
				Content: entities.MessagingPayload{
					Text: instagramWebhookPayload.Entry[0].Messaging[0].Message.Text,
					Raw:  payloadBytes,
				},
				MessageType: "text",
				Status:      entities.MessagingStatusReceived,
				CreatedAt:   shared.PtrTime(time.Now()),
			},
			Status:    entities.MessagingStatusReceived,
			CreatedAt: shared.PtrTime(time.Now()),
		},
	}
	notificationEvent := &entities.IncomingNotificationEvent{
		OrganizationId: organizationId,
		Category:       "system",
		Title:          "New Instagram message",
		Message:        "You have a new message on Instagram",
		Data:           payloadBytes,
		CreatedAt:      shared.PtrTime(time.Now()),
		UpdatedAt:      shared.PtrTime(time.Now()),
	}

	return handleIdempotency(ctx, "instagram", organizationId, payloadBytes, messagingEvent, notificationEvent)
}

// MessengerStrategy implements the MessagingStrategy interface for Messenger.
type MessengerStrategy struct{}

func (s *MessengerStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	err := checkOrganization(ctx, organizationId)
	if err != nil {
		rlog.Error("Failed to verify organization", "error", err)
		return err
	}
	messengerManager.WebhookVerify(w, r)
	return nil
}

func (s *MessengerStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	err := checkOrganization(ctx, organizationId)
	if err != nil {
		rlog.Error("Failed to verify organization", "error", err)
		return err
	}
	err = checkIntegrationEnabled(ctx, organizationId, "messenger")
	if err != nil {
		rlog.Error("Integration not enabled", "error", err)
		return err
	}
	messengerWebhookPayload := messengerManager.WebhookCallback(w, r)
	rlog.Info("Received Messenger webhook payload", "payload", messengerWebhookPayload)

	payloadBytes, err := json.Marshal(messengerWebhookPayload)
	if err != nil {
		rlog.Error("Failed to marshal payload", "err", err)
		return err
	}
	messagingEvent := &entities.IncomingMessagingEvent{
		MessagingEventBase: entities.MessagingEventBase{
			Id:   uuid.NewString(),
			Type: entities.IncomingEventType,
			Message: entities.Messaging{
				Id: uuid.NewString(),
				Metadata: entities.MessagingMetadata{
					OrganizationId: organizationId,
					Channel:        entities.MessagingChannelMessenger,
					SenderType:     entities.CustomerSenderType,
					SenderId:       messengerWebhookPayload.Entry[0].Messaging[0].Sender.ID,
				},
				Content: entities.MessagingPayload{
					Text: messengerWebhookPayload.Entry[0].Messaging[0].Message.Text,
					Raw:  payloadBytes,
				},
				MessageType: "text",
				Status:      entities.MessagingStatusReceived,
				CreatedAt:   shared.PtrTime(time.Now()),
			},
			Status:    entities.MessagingStatusReceived,
			CreatedAt: shared.PtrTime(time.Now()),
		},
	}
	notificationEvent := &entities.IncomingNotificationEvent{
		OrganizationId: organizationId,
		Category:       "system",
		Title:          "New Messenger message",
		Message:        "You have a new message on Messenger",
		Data:           payloadBytes,
		CreatedAt:      shared.PtrTime(time.Now()),
		UpdatedAt:      shared.PtrTime(time.Now()),
	}

	return handleIdempotency(ctx, "messenger", organizationId, payloadBytes, messagingEvent, notificationEvent)
}

// TelegramStrategy implements the MessagingStrategy interface for Telegram.
type TelegramStrategy struct{}

func (s *TelegramStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	// Telegram does not require GET verification, but respond with 200 OK
	return nil
}

func (s *TelegramStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	err := checkOrganization(ctx, organizationId)
	if err != nil {
		rlog.Error("Failed to verify organization", "error", err)
		return err
	}
	err = checkIntegrationEnabled(ctx, organizationId, "telegram")
	if err != nil {
		rlog.Error("Integration not enabled", "error", err)
		return err
	}
	telegramWebhookPayload := telegramManager.WebhookCallback(w, r)
	rlog.Info("Received Telegram webhook payload", "payload", telegramWebhookPayload)

	payloadBytes, err := json.Marshal(telegramWebhookPayload)
	if err != nil {
		rlog.Error("Failed to marshal payload", "err", err)
		return err
	}
	messagingEvent := &entities.IncomingMessagingEvent{
		MessagingEventBase: entities.MessagingEventBase{
			Id:   uuid.NewString(),
			Type: entities.IncomingEventType,
			Message: entities.Messaging{
				Id: uuid.NewString(),
				Metadata: entities.MessagingMetadata{
					OrganizationId: organizationId,
					Channel:        entities.MessagingChannelTelegram,
					SenderType:     entities.CustomerSenderType,
					SenderId:       fmt.Sprint(telegramWebhookPayload.Message.From.ID),
				},
				Content: entities.MessagingPayload{
					Text: telegramWebhookPayload.Message.Text,
					Raw:  payloadBytes,
				},
				MessageType: "text",
				Status:      entities.MessagingStatusReceived,
				CreatedAt:   shared.PtrTime(time.Now()),
			},
			Status:    entities.MessagingStatusReceived,
			CreatedAt: shared.PtrTime(time.Now()),
		},
	}
	notificationEvent := &entities.IncomingNotificationEvent{
		Id:             uuid.NewString(),
		OrganizationId: organizationId,
		Category:       "system",
		Title:          "New Telegram message",
		Message:        "You have a new message on Telegram",
		Data:           payloadBytes,
		CreatedAt:      shared.PtrTime(time.Now()),
		UpdatedAt:      shared.PtrTime(time.Now()),
	}

	return handleIdempotency(ctx, "telegram", organizationId, payloadBytes, messagingEvent, notificationEvent)
}

// WebStrategy implements the MessagingStrategy interface for web.
type WebStrategy struct{}

func (s *WebStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	// Web does not require verification, but respond with 200 OK
	return nil
}

func (s *WebStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	err := checkOrganization(ctx, organizationId)
	if err != nil {
		rlog.Error("Failed to verify organization", "error", err)
		return err
	}
	err = checkIntegrationEnabled(ctx, organizationId, "web")
	if err != nil {
		rlog.Error("Integration not enabled", "error", err)
		return err
	}
	return handleIdempotency(ctx, "web", organizationId, nil, &entities.IncomingMessagingEvent{}, &entities.IncomingNotificationEvent{})
}

func ProcessIncomingMessagingEvent(ctx context.Context, event *entities.IncomingMessagingEvent) error {
	rlog.Info("Processing incoming messaging event", "event", event)
	orgID := event.Message.Metadata.OrganizationId
	channel := string(event.Message.Metadata.Channel)
	senderID := event.Message.Metadata.SenderId

	// check if integration is enabled
	err := checkIntegrationEnabled(ctx, orgID, channel)
	if err != nil {
		rlog.Error("Integration not enabled", "error", err)
		return nil // drop silently or return err to retry
	}

	// upsert conversation + customer once query
	// First, upsert customer
	var customer entities.Customer
	var customerID string
	row := databaseManager.QueryRow(ctx, `
		SELECT id FROM customers WHERE organization_id = $1 AND phone = $2 AND deleted_at IS NULL`, orgID, senderID)
	err = row.Scan(&customerID)
	if err == sql.ErrNoRows {
		customerID = uuid.NewString()
		customer.Id = customerID
		customer.OrganizationId = orgID
		customer.Name = "Messaging Customer " + senderID
		customer.Phone = &senderID
		customer.Email = "" // default or from payload if available
		customer.CreatedAt = shared.PtrTime(time.Now())
		customer.UpdatedAt = shared.PtrTime(time.Now())
		_, err = databaseManager.Exec(ctx, `
			INSERT INTO customers (id, organization_id, name, email, phone, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7)`,
			customer.Id, customer.OrganizationId, customer.Name, customer.Email, customer.Phone, customer.CreatedAt, customer.UpdatedAt)
		if err != nil {
			rlog.Error("Failed to insert new customer", "error", err)
			return err
		}
		// Publish CustomerUpdatedEvent
		_, err = shared.CustomerUpdatedEventManager.Publish(ctx, &entities.CustomerUpdatedEvent{
			CustomerId:     customerID,
			OrganizationId: orgID,
			EventType:      "created",
			Timestamp:      shared.PtrTime(time.Now()),
			Before:         &entities.Customer{},
			After:          &customer,
		})
		if err != nil {
			rlog.Error("Failed to publish customer updated event", "error", err)
		}
	} else if err != nil {
		rlog.Error("Failed to query customer", "error", err)
		return err
	}

	// Get integration_id
	var integrationID string
	row = databaseManager.QueryRow(ctx, `
		SELECT id FROM integrations WHERE organization_id = $1 AND provider = $2 AND is_active = true AND deleted_at IS NULL LIMIT 1`, orgID, channel)
	err = row.Scan(&integrationID)
	if err == sql.ErrNoRows {
		rlog.Error("No active integration found for channel", "channel", channel)
		return errors.New("no active integration for channel")
	} else if err != nil {
		rlog.Error("Failed to query integration", "error", err)
		return err
	}

	// Upsert conversation
	var conv entities.Conversation
	var convID string = event.Message.Metadata.ConversationId
	if convID == "" {
		convID = uuid.NewString()
	}
	row = databaseManager.QueryRow(ctx, `
		SELECT id FROM conversations WHERE organization_id = $1 AND external_id = $2 AND deleted_at IS NULL`, orgID, convID)
	err = row.Scan(&convID)
	if err == sql.ErrNoRows {
		conv.Id = convID
		conv.OrganizationId = orgID
		conv.CustomerId = customerID
		conv.IntegrationId = integrationID
		conv.Channel = channel
		conv.ExternalId = convID
		conv.ExternalUserId = senderID
		conv.Status = "active"
		conv.AiEnabled = true
		conv.CreatedAt = shared.PtrTime(time.Now())
		conv.UpdatedAt = shared.PtrTime(time.Now())
		_, err = databaseManager.Exec(ctx, `
			INSERT INTO conversations (id, organization_id, customer_id, integration_id, channel, external_id, external_user_id, status, ai_enabled, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
			conv.Id, conv.OrganizationId, conv.CustomerId, conv.IntegrationId, conv.Channel, conv.ExternalId, conv.ExternalUserId, conv.Status, conv.AiEnabled, conv.CreatedAt, conv.UpdatedAt)
		if err != nil {
			rlog.Error("Failed to insert new conversation", "error", err)
			return err
		}
		// Publish ConversationStatusEvent if needed
	} else if err != nil {
		rlog.Error("Failed to query conversation", "error", err)
		return err
	}

	// save message incoming to conversation
	msgID := uuid.NewString()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO messages (id, conversation_id, sender_type, sender_id, content, message_type, status, created_at, updated_at, external_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		msgID, convID, string(event.Message.Metadata.SenderType), senderID, event.Message.Content.Text, event.Message.MessageType, string(entities.MessagingStatusReceived),
		shared.PtrTime(time.Now()), shared.PtrTime(time.Now()), event.Message.Id)
	if err != nil {
		rlog.Error("Failed to save incoming message", "error", err)
		return err
	}

	// publish message to agent scalation
	_, err = shared.AgentScalationEventManager.Publish(ctx, &entities.AgentScalationEvent{
		ConversationId: convID,
		OrganizationId: orgID,
		Message:        event.Message.Content.Text,
		Timestamp:      shared.PtrTime(time.Now()),
	})
	if err != nil {
		rlog.Error("Failed to publish agent scalation event", "error", err)
		return err
	}

	// update metrics and conversation statuses
	// Update conversation (trigger will handle message_count, last_message_at)
	_, err = databaseManager.Exec(ctx, `
		UPDATE conversations SET updated_at = $1 WHERE id = $2`,
		shared.PtrTime(time.Now()), convID)
	if err != nil {
		rlog.Error("Failed to update conversation", "error", err)
		return err
	}

	// Publish usage event
	_, err = shared.IncomingUsageEventManager.Publish(ctx, &entities.IncomingUsageEvent{
		OrganizationId: orgID,
		MetricKey:      "messages_per_month",
		Increment:      1,
		EventTime:      time.Now(),
		Metadata:       json.RawMessage(fmt.Sprintf(`{"organization_id": "%s", "channel": "%s"}`, orgID, channel)),
	})
	if err != nil {
		rlog.Error("Failed to publish usage event", "error", err)
		// non-fatal
	}

	return nil
}

func SendOutgoingMessagingEvent(ctx context.Context, event *entities.OutgoingMessagingEvent) error {
	rlog.Info("Sending outgoing messaging event", "event", event)
	switch event.Message.Metadata.Channel {
	case "web":
		wsHub.SendTo(event.MessagingEventBase.Message.Metadata.UserId, nil)
		return nil
	case "whatsapp":
		switch event.Message.MessageType {
		case "text":
			whatsappManager.SendTextMessage(ctx, shared.WSSendTextMessageRequest{
				PhoneNumber: event.Message.Metadata.SenderId,
				Message:     event.Message.Content.Text,
			})
			return nil
		case "image":
			whatsappManager.SendImageMessage(ctx, shared.WSSendImageMessageRequest{
				PhoneNumber: event.Message.Metadata.SenderId,
				ImageUrl:    event.Message.Content.ImageUrl,
			})
			return nil
		default:
			return fmt.Errorf("unknown event type: %s", event.Message.MessageType)
		}
	case "messenger":
		messengerManager.SendTextMessage(ctx, shared.MSSendTextMessageRequest{})
		return nil
	case "instagram":
		instagramManager.SendTextMessage(ctx, shared.IGSendTextMessageRequest{})
		return nil
	case "telegram":
		telegramManager.SendTextMessage(ctx, shared.TGSendTextMessageRequest{})
		return nil
	default:
		return fmt.Errorf("unknown event platform: %s", event.Message.Metadata.Channel)
	}
}

//encore:api auth method=GET path=/conversations
func GetConversations(ctx context.Context, req *dto.GetConversationsRequest) (*dto.GetConversationsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	pagination := pageReq.BuildResponse(100)

	return &dto.GetConversationsResponse{
		Code:          200,
		Message:       "conversations retrieved successfully",
		Conversations: []*entities.Conversation{},
		Pagination:    pagination,
	}, nil
}
