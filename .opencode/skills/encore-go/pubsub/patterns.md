# Encore.go — Pub/Sub Patterns

## ⚠️ HARD RULE (auto-promoted from 3 production failures)
Topic name casing MUST match exactly between publisher and subscriber.
Encore does NOT normalize casing. "UserCreated" ≠ "usercreated".

## Topic Declaration
```go
// In the PUBLISHER service file
var UserCreated = pubsub.NewTopic[*UserCreatedEvent]("UserCreated", pubsub.TopicConfig{
    DeliveryGuarantee: pubsub.AtLeastOnce,
})
```

## Subscription
```go
// In the SUBSCRIBER service file — name MUST match exactly
var _ = pubsub.NewSubscription(publisher.UserCreated, "send-welcome-email",
    pubsub.SubscriptionConfig[*publisher.UserCreatedEvent]{
        Handler: handleUserCreated,
    },
)
```

## Idempotency (at-least-once delivery)
Every handler MUST be idempotent. Use idempotency keys in DB.
```go
func handleUserCreated(ctx context.Context, event *UserCreatedEvent) error {
    // Check if already processed
    if alreadyProcessed(ctx, event.EventID) { return nil }
    // ... process
    markProcessed(ctx, event.EventID)
    return nil
}
```
