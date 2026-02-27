package shared

// Package events provides all pub/sub topic definitions for the platform.
// Each topic follows AtLeastOnce delivery to guarantee no event loss.
package events

import (
	"encore.app/server/shared/entities"
	"encore.dev/pubsub"
)

// SchedulingEventTopic is published by the scheduling service when appointments
// are created, updated, or cancelled. Consumed by notification, ai-agent, and usage.
var SchedulingEventTopic = pubsub.NewTopic[*entities.SchedulingEvent](
	"scheduling-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// PaymentEventTopic is published by the payment service upon transaction lifecycle
// changes (initiated, completed, failed, refunded). Consumed by invoicing and notification.
var PaymentEventTopic = pubsub.NewTopic[*entities.PaymentEvent](
	"payment-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// IncomingMessagingEventTopic carries inbound messages from external channels
// (WhatsApp, SMS, email) into the platform. Consumed by messaging and ai-agent.
var IncomingMessagingEventTopic = pubsub.NewTopic[*entities.IncomingMessagingEvent](
	"incoming-messaging-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// OutgoingMessagingEventTopic carries outbound messages to be dispatched to
// external channels. Consumed by the messaging service.
var OutgoingMessagingEventTopic = pubsub.NewTopic[*entities.OutgoingMessagingEvent](
	"outgoing-messaging-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// NotificationEventTopic is consumed by the notification service to fan out
// alerts (push, email, SMS) triggered by any upstream service.
var NotificationEventTopic = pubsub.NewTopic[*entities.NotificationEvent](
	"notification-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// UsageEventTopic is consumed by the usage service to track metered consumption
// per tenant/subscription for billing and analytics purposes.
var UsageEventTopic = pubsub.NewTopic[*entities.UsageEvent](
	"usage-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// AIAgentEventTopic is consumed by the ai-agent service to trigger autonomous
// workflows such as escalation handling and knowledge retrieval.
var AIAgentEventTopic = pubsub.NewTopic[*entities.AIAgentEvent](
	"ai-agent-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// ReviewEventTopic is consumed by the reviews service to request or process
// post-interaction customer feedback.
var ReviewEventTopic = pubsub.NewTopic[*entities.ReviewEvent](
	"review-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// InvoiceEventTopic is consumed by the invoicing service to generate and deliver
// invoices after a successful payment or billing cycle.
var InvoiceEventTopic = pubsub.NewTopic[*entities.InvoiceEvent](
	"invoice-events",
	pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)
