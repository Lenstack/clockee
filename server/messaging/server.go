package messaging

import (
	"fmt"
	"net/http"

	"encore.app/server/shared/entities"
	"encore.dev/pubsub"
)

var (
	MessagingEventManager = pubsub.NewTopic[*entities.MessagingEvent]("messaging-events", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
)

type IMessagingStrategy interface {
	Verify(w http.ResponseWriter, r *http.Request)
	Webhook(w http.ResponseWriter, r *http.Request)
}

var strategies = map[string]IMessagingStrategy{
	"whatsapp": &WhatsAppStrategy{},
}

func GetStrategy(platform string) (IMessagingStrategy, error) {
	s, ok := strategies[platform]
	if !ok {
		return nil, fmt.Errorf("unsupported platform: %s", platform)
	}
	return s, nil
}

//encore:api public raw method=GET path=/messaging/:platform/webhook/:organizationId
func VerifyWebhook(w http.ResponseWriter, r *http.Request) {
	platform := r.URL.Query().Get("platform")
	strategy, err := GetStrategy(platform)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	strategy.Verify(w, r)
}

//encore:api public raw method=POST path=/messaging/:platform/webhook/:organizationId
func ReceiveWebhook(w http.ResponseWriter, r *http.Request) {
	platform := r.URL.Query().Get("platform")
	strategy, err := GetStrategy(platform)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	strategy.Webhook(w, r)
}

// WhatsAppStrategy implements the MessagingStrategy interface for WhatsApp.
type WhatsAppStrategy struct{}

func (s *WhatsAppStrategy) Verify(w http.ResponseWriter, r *http.Request) {}

func (s *WhatsAppStrategy) Webhook(w http.ResponseWriter, r *http.Request) {}
