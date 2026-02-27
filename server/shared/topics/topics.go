package topics

import (
	"encore.app/server/shared/events"
	"encore.dev/pubsub"
)

// SchedulingEventTopic is published by the scheduling service when appointments
// are created, updated, or cancelled. Consumed by notification, ai-agent, and usage.
var SchedulingEventTopic = pubsub.NewTopic[*events.SchedulingEvent](
	"scheduling-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// PaymentEventTopic is published by the payment service upon transaction lifecycle
// changes (initiated, completed, failed, refunded). Consumed by invoicing and notification.
var PaymentEventTopic = pubsub.NewTopic[*events.PaymentEvent](
	"payment-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// MessagingEventTopic carries inbound - outbound messages from external channels
// (WhatsApp, SMS, email) into the platform. Consumed by messaging and ai-agent.
var MessagingEventTopic = pubsub.NewTopic[*events.MessagingEvent](
	"messaging-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// NotificationEventTopic is consumed by the notification service to fan out
// alerts (push, email, SMS) triggered by any upstream service.
var NotificationEventTopic = pubsub.NewTopic[*events.NotificationEvent](
	"notification-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// UsageEventTopic is consumed by the usage service to track metered consumption
// per tenant/subscription for billing and analytics purposes.
var UsageEventTopic = pubsub.NewTopic[*events.UsageEvent](
	"usage-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// AgentEventTopic is consumed by the ai-agent service to trigger autonomous
// workflows such as escalation handling and knowledge retrieval.
var AgentEventTopic = pubsub.NewTopic[*events.AgentEvent](
	"agent-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// ReviewEventTopic is consumed by the reviews service to request or process
// post-interaction customer feedback.
var ReviewEventTopic = pubsub.NewTopic[*events.ReviewEvent](
	"review-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// InvoiceEventTopic is consumed by the invoicing service to generate and deliver
// invoices after a successful payment or billing cycle.
var InvoiceEventTopic = pubsub.NewTopic[*events.InvoiceEvent](
	"invoice-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)
