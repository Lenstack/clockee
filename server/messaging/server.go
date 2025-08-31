package messaging

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"

	"encore.app/server/shared/entities"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"github.com/google/uuid"
)

var (
	MessagingEventManager = pubsub.NewTopic[*entities.MessagingEvent]("messaging-events", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
	cacheManager          = cache.NewCluster("cache-messaging-events", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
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
}

func GetStrategy(platform string) (IMessagingStrategy, error) {
	strategy, ok := strategies[platform]
	if !ok {
		return nil, fmt.Errorf("unsupported platform: %s", platform)
	}
	return strategy, nil
}

func ParseWebhookEvent(r *http.Request) (*entities.MessagingEvent, error) {
	body, _ := io.ReadAll(r.Body)
	var payload map[string]any
	if err := json.Unmarshal(body, &payload); err != nil {
		return nil, err
	}

	return &entities.MessagingEvent{
		Id:      uuid.NewString(),
		Payload: body,
	}, nil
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
	}
}

// WhatsAppStrategy implements the MessagingStrategy interface for WhatsApp.
type WhatsAppStrategy struct{}

func (s *WhatsAppStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error {
	return nil
}
func (s *WhatsAppStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error {
	event, err := ParseWebhookEvent(r)
	if err != nil {
		return fmt.Errorf("invalid payload: %w", err)
	}

	_, err = MessagingEventManager.Publish(ctx, event)
	if err != nil {
		rlog.Error("failed to publish event")
		return fmt.Errorf("failed to publish event: %w", err)
	}

	return nil
}

// InstagramStrategy implements the MessagingStrategy interface for Instagram.
type InstagramStrategy struct{}

func (s *InstagramStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error {
	return nil
}
func (s *InstagramStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error {
	return nil
}

// MessengerStrategy implements the MessagingStrategy interface for Messenger.
type MessengerStrategy struct{}

func (s *MessengerStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error {
	return nil
}
func (s *MessengerStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error {
	return nil
}

// TelegramStrategy implements the MessagingStrategy interface for Telegram.
type TelegramStrategy struct{}

func (s *TelegramStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error {
	return nil
}
func (s *TelegramStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error {
	return nil
}
