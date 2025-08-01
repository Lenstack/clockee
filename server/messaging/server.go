package messaging

import (
	"net/http"

	"encore.app/server/messaging/entities"
	"encore.app/server/shared"
	"encore.dev/pubsub"
	"encore.dev/storage/sqldb"
)

var (
	clockeeDB    = sqldb.Named("clockee")
	hub          = shared.NewHub(shared.DefaultConfig)
	messageTopic = pubsub.NewTopic[*entities.MessageEvent]("message-events", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
)

//encore:api public raw method=GET path=/whatsapp/webhook/:organizationId
func WhatsAppVerify(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=POST path=/whatsapp/webhook/:organizationId
func WhatsAppWebhook(w http.ResponseWriter, r *http.Request) {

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
