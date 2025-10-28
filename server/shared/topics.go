package shared

import (
	"encore.app/server/shared/entities"
	"encore.dev/pubsub"
)

var (
	IncomingMessagingEventManager = pubsub.NewTopic[*entities.IncomingMessagingEvent](
		"incoming-messaging-events",
		pubsub.TopicConfig{
			DeliveryGuarantee: pubsub.AtLeastOnce,
		},
	)
	OutgoingMessagingEventManager = pubsub.NewTopic[*entities.OutgoingMessagingEvent](
		"outgoing-messaging-events",
		pubsub.TopicConfig{
			DeliveryGuarantee: pubsub.AtLeastOnce,
		},
	)
	IncomingNotificationEventManager = pubsub.NewTopic[*entities.IncomingNotificationEvent](
		"incoming-notification-events",
		pubsub.TopicConfig{
			DeliveryGuarantee: pubsub.AtLeastOnce,
		},
	)
	AppointmentEventManager = pubsub.NewTopic[*entities.AppointmentEvent](
		"appointment-events",
		pubsub.TopicConfig{
			DeliveryGuarantee: pubsub.AtLeastOnce,
		},
	)
	PaymentEventManager = pubsub.NewTopic[*entities.PaymentEvent](
		"payment-events",
		pubsub.TopicConfig{
			DeliveryGuarantee: pubsub.AtLeastOnce,
		},
	)
	IncomingUsageEventManager = pubsub.NewTopic[*entities.UsageEvent](
		"incoming-usage-events",
		pubsub.TopicConfig{
			DeliveryGuarantee: pubsub.AtLeastOnce,
		},
	)
)
