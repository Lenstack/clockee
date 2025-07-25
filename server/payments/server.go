package payments

import (
	"encore.app/server/payments/entities"
	"encore.dev/pubsub"
)

var (
	paymentTopic = pubsub.NewTopic[*entities.PaymentEvent]("payment-events", pubsub.TopicConfig{
		DeliveryGuarantee: pubsub.AtLeastOnce,
	})
)
