package messaging

import (
	"encore.app/server/messaging/entities"
	"encore.app/server/shared"
	"encore.dev/pubsub"
	"encore.dev/storage/sqldb"
)

var (
	clockeeDB    = sqldb.Named("clockee")
	hub          = shared.NewHub(shared.DefaultConfig)
	messageTopic = pubsub.NewTopic[*entities.MessageEvent]("message-events", pubsub.TopicConfig{
		DeliveryGuarantee: pubsub.AtLeastOnce,
	})
)
