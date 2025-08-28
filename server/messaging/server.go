package messaging

import (
	"fmt"
	"net/http"

	"encore.app/server/shared/entities"
	"encore.dev/pubsub"
	"encore.dev/storage/cache"
)

var (
	MessagingEventManager = pubsub.NewTopic[*entities.MessagingEvent]("messaging-events", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
	cacheManager          = cache.NewCluster("cache-webhook-events", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

type IMessagingStrategy interface {
	Verify(w http.ResponseWriter, r *http.Request)
	Webhook(w http.ResponseWriter, r *http.Request)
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

//encore:api public raw method=GET path=/messaging/:platform/webhook/:organizationId
func VerifyWebhook(w http.ResponseWriter, r *http.Request) {
	platform := r.PathValue("platform")
	strategy, err := GetStrategy(platform)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	strategy.Verify(w, r)
}

//encore:api public raw method=POST path=/messaging/:platform/webhook/:organizationId
func ReceiveWebhook(w http.ResponseWriter, r *http.Request) {
	platform := r.PathValue("platform")
	strategy, err := GetStrategy(platform)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	strategy.Webhook(w, r)
}

// WhatsAppStrategy implements the MessagingStrategy interface for WhatsApp.
type WhatsAppStrategy struct{}

func (s *WhatsAppStrategy) Verify(w http.ResponseWriter, r *http.Request)  {}
func (s *WhatsAppStrategy) Webhook(w http.ResponseWriter, r *http.Request) {}

// InstagramStrategy implements the MessagingStrategy interface for Instagram.
type InstagramStrategy struct{}

func (s *InstagramStrategy) Verify(w http.ResponseWriter, r *http.Request)  {}
func (s *InstagramStrategy) Webhook(w http.ResponseWriter, r *http.Request) {}

// MessengerStrategy implements the MessagingStrategy interface for Messenger.
type MessengerStrategy struct{}

func (s *MessengerStrategy) Verify(w http.ResponseWriter, r *http.Request)  {}
func (s *MessengerStrategy) Webhook(w http.ResponseWriter, r *http.Request) {}

// TelegramStrategy implements the MessagingStrategy interface for Telegram.
type TelegramStrategy struct{}

func (s *TelegramStrategy) Verify(w http.ResponseWriter, r *http.Request)  {}
func (s *TelegramStrategy) Webhook(w http.ResponseWriter, r *http.Request) {}
