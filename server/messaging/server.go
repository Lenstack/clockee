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

//encore:api public raw method=GET path=/webhook/whatsapp/:organizationId
func WhatsAppVerify(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=POST path=/webhook/whatsapp/:organizationId
func WhatsAppWebhook(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=GET path=/webhook/messenger/:organizationId
func MessengerVerify(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=POST path=/webhook/messenger/:organizationId
func MessengerWebhook(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=GET path=/webhook/instagram/:organizationId
func InstagramVerify(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=POST path=/webhook/instagram/:organizationId
func InstagramWebhook(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=GET path=/webhook/telegram/:organizationId
func TelegramVerify(w http.ResponseWriter, r *http.Request) {

}

//encore:api public raw method=POST path=/webhook/telegram/:organizationId
func TelegramWebhook(w http.ResponseWriter, r *http.Request) {

}
