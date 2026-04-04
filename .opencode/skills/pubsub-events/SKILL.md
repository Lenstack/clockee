---
name: pubsub-events
description: Pub/Sub event architecture — 12 topics, 15 event types, cross-service async communication, subscription patterns, idempotency.
summary: "shared/topics/topics.go (12 topics), shared/events/ (15 event types), at-least-once delivery, handler idempotency, topic references."
token_hint: full
compatibility: opencode
---

# Pub/Sub Events — Clockee Event-Driven Architecture

## Architecture

Clockee uses Encore Pub/Sub for all cross-service communication. **12 topics** connect **12 services** with **15 event types**.

### Topic Registry (`shared/topics/topics.go`)

| Topic | Name | Publisher | Primary Subscriber |
|-------|------|-----------|-------------------|
| `SchedulingEventTopic` | `scheduling-events` | scheduling | notifications, usage |
| `PaymentEventTopic` | `payment-events` | payments, subscriptions | notifications, usage |
| `MessagingEventTopic` | `messaging-events` | messaging | agents, usage |
| `NotificationEventTopic` | `notification-events` | notifications | (SSE delivery) |
| `UsageEventTopic` | `usage-events` | all services | usage analytics |
| `AgentEventTopic` | `agent-events` | agents | notifications |
| `KnowledgeEventTopic` | `knowledge-events` | agents | (knowledge base sync) |
| `ReviewEventTopic` | `review-events` | (future) | notifications |
| `InvoiceEventTopic` | `invoice-events` | subscriptions | notifications |
| `SubscriptionEventTopic` | `subscription-events` | subscriptions | organizations |
| `UserEventTopic` | `user-events` | authentication | organizations |
| `OrganizationEventTopic` | `organization-events` | organizations | all services |

### Event Types (`shared/events/`)

| File | Event Type | Key Fields |
|------|-----------|------------|
| `base.go` | `BaseEvent` | `EventType`, `OrganizationID`, `UserID`, `Timestamp`, `EventID` |
| `auth.go` | `AuthEvent` | `AuthEventType` (created, logged_in, locked_out) |
| `messaging.go` | `MessagingEvent` | `Platform`, `ExternalUserID`, `Message`, `MediaType` |
| `scheduling.go` | `SchedulingEvent` | `AppointmentID`, `ServiceID`, `StaffID`, `Status` |
| `payment.go` | `PaymentEvent` | `PaymentID`, `Amount`, `Currency`, `Status` |
| `subscription.go` | `SubscriptionEvent` | `SubscriptionID`, `PlanID`, `Status`, `StripeEventID` |
| `agent.go` | `AgentEvent` | `AgentID`, `ConversationID`, `Intent`, `Confidence` |
| `notification.go` | `NotificationEvent` | `NotificationID`, `Channel`, `Priority` |
| `usage.go` | `UsageEvent` | `EventType`, `Count`, `ResourceType` |
| `organization.go` | `OrganizationEvent` | `OrgEventType` (created, updated, deleted) |
| `invoice.go` | `InvoiceEvent` | `InvoiceID`, `Amount`, `Status` |
| `knowledge.go` | `KnowledgeEvent` | `KnowledgeID`, `Action` |
| `review.go` | `ReviewEvent` | `ReviewID`, `Rating`, `Status` |

## Publishing Pattern

```go
import "encore.app/server/shared/topics"
import "encore.app/server/shared/events"

// Create event with base metadata
event := &events.SchedulingEvent{
    BaseEvent: events.NewBaseEvent("appointment.created", orgID, userID),
    AppointmentID: appointmentID,
    ServiceID:     serviceID,
    StaffID:       staffID,
    Status:        "confirmed",
}

// Publish to topic
msgID, err := topics.SchedulingEventTopic.Publish(ctx, event)
if err != nil {
    rlog.Error("failed to publish scheduling event", "error", err)
    // Don't fail the endpoint — event publishing is best-effort
}
```

## Subscription Pattern

```go
import (
    "context"
    "encore.app/server/shared/topics"
    "encore.app/server/shared/events"
    "encore.dev/pubsub"
)

// Subscribe to topic — handler must be idempotent
var _ = pubsub.NewSubscription[*events.MessagingEvent](
    topics.MessagingEventTopic, "agent-messaging-handler",
    pubsub.SubscriptionConfig[*events.MessagingEvent]{
        Handler: func(ctx context.Context, event *events.MessagingEvent) error {
            return ProcessAgentMessage(ctx, event)
        },
    },
)
```

## Topic Reference Pattern

Pass topic access to library code while maintaining static analysis:

```go
import "encore.dev/pubsub"

// Create a reference with publish permission
ref := pubsub.TopicRef[pubsub.Publisher[*events.NotificationEvent]](topics.NotificationEventTopic)

// Use the reference in library code
func sendNotification(ref pubsub.Publisher[*events.NotificationEvent], event *events.NotificationEvent) error {
    _, err := ref.Publish(ctx, event)
    return err
}
```

## Idempotency Requirements

**All subscription handlers MUST be idempotent** — Encore guarantees at-least-once delivery, meaning the same event may be delivered multiple times.

```go
func ProcessStripeEvent(ctx context.Context, event *events.PaymentEvent) error {
    // 1. Check if already processed
    var exists bool
    sqldb.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM processed_events WHERE event_id = $1)`, event.EventID).Scan(&exists)
    if exists {
        return nil  // Already processed
    }

    // 2. Process the event
    if err := handlePayment(ctx, event); err != nil {
        return err  // Retry will be attempted
    }

    // 3. Mark as processed
    sqldb.Exec(ctx, `INSERT INTO processed_events (event_id, processed_at) VALUES ($1, NOW())`, event.EventID)
    return nil
}
```

## Event Flow Examples

### AI Booking Flow
```
messaging → MessagingEventTopic → agents → AgentEventTopic → notifications → SSE
```

### Subscription Flow
```
Stripe webhook → PaymentEventTopic → subscriptions → SubscriptionEventTopic → organizations
```

### Usage Tracking Flow
```
any service → UsageEventTopic → usage (analytics aggregation)
```

### Appointment Flow
```
scheduling → SchedulingEventTopic → notifications (SSE) + usage (analytics)
```

## Rules

1. **Topic names are kebab-case** — `scheduling-events`, not `schedulingEvents`
2. **All events extend `BaseEvent`** — includes `EventType`, `OrganizationID`, `UserID`, `Timestamp`, `EventID`
3. **Handlers must be idempotent** — check `EventID` before processing
4. **Don't fail endpoints on publish errors** — event publishing is best-effort
5. **Use topic references** for library code — maintains static analysis
6. **One subscription per handler** — each handler gets a unique name
7. **Handle unknown event types gracefully** — log and return nil
8. **Use `pubsub.AtLeastOnce`** — all topics use this delivery guarantee
