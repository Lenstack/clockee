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

//encore:api public raw method=GET path=/webhook/:platformId/:userCode/:organizationId
func Webhook(w http.ResponseWriter, r *http.Request) {

}
