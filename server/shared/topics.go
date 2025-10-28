package shared

import (
	"encore.app/server/shared/entities"
	"encore.dev/pubsub"
)

var (
	IncomingMessagingTopic = "incoming-messaging-events"
	OutgoingMessagingTopic = "outgoing-messaging-events"
	NotificationTopic      = "notification-events"
	AppointmentTopic       = "appointment-events"
)

var (
	IncomingMessagingEventManager = pubsub.NewTopic[*entities.IncomingMessagingEvent](
		IncomingMessagingTopic,
		pubsub.TopicConfig{
			DeliveryGuarantee: pubsub.AtLeastOnce,
		},
	)
	OutgoingMessagingEventManager = pubsub.NewTopic[*entities.OutgoingMessagingEvent](
		OutgoingMessagingTopic,
		pubsub.TopicConfig{
			DeliveryGuarantee: pubsub.AtLeastOnce,
		},
	)
	NotificationEventManager = pubsub.NewTopic[*entities.NotificationEvent](
		NotificationTopic,
		pubsub.TopicConfig{
			DeliveryGuarantee: pubsub.AtLeastOnce,
		},
	)
	AppointmentEventManager = pubsub.NewTopic[*entities.AppointmentEvent](
		AppointmentTopic,
		pubsub.TopicConfig{
			DeliveryGuarantee: pubsub.AtLeastOnce,
		},
	)
)
