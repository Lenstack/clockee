package topics

import (
	"encore.app/server/shared/events"
	"encore.dev/pubsub"
)

var SchedulingEventTopic = pubsub.NewTopic[*events.SchedulingEvent](
	"scheduling-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var PaymentEventTopic = pubsub.NewTopic[*events.PaymentEvent](
	"payment-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var MessagingEventTopic = pubsub.NewTopic[*events.MessagingEvent](
	"messaging-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var NotificationEventTopic = pubsub.NewTopic[*events.NotificationEvent](
	"notification-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var UsageEventTopic = pubsub.NewTopic[*events.UsageEvent](
	"usage-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var AgentEventTopic = pubsub.NewTopic[*events.AgentEvent](
	"agent-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var KnowledgeEventTopic = pubsub.NewTopic[*events.KnowledgeEvent](
	"knowledge-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var ReviewEventTopic = pubsub.NewTopic[*events.ReviewEvent](
	"review-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var InvoiceEventTopic = pubsub.NewTopic[*events.InvoiceEvent](
	"invoice-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var SubscriptionEventTopic = pubsub.NewTopic[*events.SubscriptionEvent](
	"subscription-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var OrganizationEventTopic = pubsub.NewTopic[*events.OrganizationEvent](
	"organization-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var AuthenticationEventTopic = pubsub.NewTopic[*events.AuthenticationEvent](
	"authentication-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var IntegrationEventTopic = pubsub.NewTopic[*events.IntegrationEvent](
	"integration-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

var InventoryEventTopic = pubsub.NewTopic[*events.InventoryEvent](
	"inventory-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)
