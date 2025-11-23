package shared

import (
	"encore.app/server/shared/entities"
	"encore.dev/pubsub"
)

var IncomingMessagingEventManager = pubsub.NewTopic[*entities.IncomingMessagingEvent](
	"incoming-messaging-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var OutgoingMessagingEventManager = pubsub.NewTopic[*entities.OutgoingMessagingEvent](
	"outgoing-messaging-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var AppointmentCreatedEventManager = pubsub.NewTopic[*entities.AppointmentCreatedEvent](
	"appointment-created-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var AppointmentStatusEventManager = pubsub.NewTopic[*entities.AppointmentStatusEvent](
	"appointment-status-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var IncomingPaymentEventManager = pubsub.NewTopic[*entities.IncomingPaymentEvent](
	"incoming-payment-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var IncomingNotificationEventManager = pubsub.NewTopic[*entities.IncomingNotificationEvent](
	"incoming-notification-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var AgentScalationEventManager = pubsub.NewTopic[*entities.AgentScalationEvent](
	"agent-scalation-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var AgentKnowledgeBaseEventManager = pubsub.NewTopic[*entities.AgentKnowledgeBaseEvent](
	"agent-knowledge-base-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var ConversationStatusEventManager = pubsub.NewTopic[*entities.ConversationStatusEvent](
	"conversation-status-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var CustomerUpdatedEventManager = pubsub.NewTopic[*entities.CustomerUpdatedEvent](
	"customer-updated-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var StaffAvailabilityEventManager = pubsub.NewTopic[*entities.StaffAvailabilityEvent](
	"staff-availability-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var IncomingUsageEventManager = pubsub.NewTopic[*entities.IncomingUsageEvent](
	"incoming-usage-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var UploadDocumentEventManager = pubsub.NewTopic[*entities.UploadDocumentEvent](
	"upload-document-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)
