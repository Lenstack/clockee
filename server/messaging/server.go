package messaging

import (
	"net/http"

	"encore.app/server/shared/entities"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"github.com/google/uuid"
)

var (
	MessagingEventManager = pubsub.NewTopic[*entities.MessagingEvent]("messaging-events", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
)

//encore:api public raw method=GET path=/whatsapp/webhook/:organizationId
func WhatsAppVerify(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=POST path=/whatsapp/webhook/:organizationId
func WhatsAppWebhook(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	// Publish a messaging event to process by AI agent
	_, err := MessagingEventManager.Publish(ctx, &entities.MessagingEvent{
		Id: uuid.NewString(),
	})
	if err != nil {
		rlog.Error("failed to publish messaging event", "error", err)
		http.Error(w, "failed to publish messaging event", http.StatusInternalServerError)
		return
	}
}

//encore:api public raw method=GET path=/messenger/webhook/:organizationId
func MessengerVerify(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=POST path=/messenger/webhook/:organizationId
func MessengerWebhook(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=GET path=/instagram/webhook/:organizationId
func InstagramVerify(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=POST path=/instagram/webhook/:organizationId
func InstagramWebhook(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=GET path=/telegram/webhook/:organizationId
func TelegramVerify(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=POST path=/telegram/webhook/:organizationId
func TelegramWebhook(w http.ResponseWriter, r *http.Request) {

}
