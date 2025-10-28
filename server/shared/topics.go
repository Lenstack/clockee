package shared

import (
	"encore.app/server/shared/entities"
	"encore.dev/pubsub"
)

var IncomingMessagingEvents = pubsub.NewTopic[*entities.IncomingMessagingEvent](
	"incoming-messaging-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var OutgoingMessagingEvents = pubsub.NewTopic[*entities.OutgoingMessagingEvent](
	"outgoing-messaging-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var AppointmentCreatedEvents = pubsub.NewTopic[*entities.AppointmentCreatedEvent](
	"appointment-created-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var AppointmentStatusEvents = pubsub.NewTopic[*entities.AppointmentStatusEvent](
	"appointment-status-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var IncomingPaymentEvents = pubsub.NewTopic[*entities.IncomingPaymentEvent](
	"incoming-payment-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var IncomingNotificationEvents = pubsub.NewTopic[*entities.IncomingNotificationEvent](
	"incoming-notification-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var AgentScalationEvents = pubsub.NewTopic[*entities.AgentScalationEvent](
	"agent-scalation-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var ConversationStatusEvents = pubsub.NewTopic[*entities.ConversationStatusEvent](
	"conversation-status-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var CustomerUpdatedEvents = pubsub.NewTopic[*entities.CustomerUpdatedEvent](
	"customer-updated-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var StaffAvailabilityEvents = pubsub.NewTopic[*entities.StaffAvailabilityEvent](
	"staff-availability-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var IncomingUsageEvents = pubsub.NewTopic[*entities.IncomingUsageEvent](
	"incoming-usage-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)
