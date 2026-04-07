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

// UserEventTopic is the shared topic for user lifecycle events.
// Published by: authentication service
// Subscribed by: organizations service (and other services that need user events)
var UserEventTopic = pubsub.NewTopic[*events.AuthEvent](
	"user-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// OrganizationEventTopic is the shared topic for organization lifecycle events.
// Published by: organizations service
// Subscribed by: other services that need org events
var OrganizationEventTopic = pubsub.NewTopic[*events.OrganizationEvent](
	"organization-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// IntegrationEventTopic is the shared topic for integration lifecycle events.
// Published by: integrations service
// Subscribed by: notifications, messaging, and other services
var IntegrationEventTopic = pubsub.NewTopic[*events.IntegrationEvent](
	"integration-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)
