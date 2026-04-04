---
name: encore-go/pubsub
summary: "Encore.go Pub/Sub: topic declaration, at-least-once idempotency, casing rules."
token_hint: full
---
# Encore.go — Pub/Sub Patterns

## ⚠️ TIER-3 HARD RULE (RULE-1 — promoted from 3 production failures)
Topic name casing MUST match exactly between publisher and subscriber.
Encore does NOT normalize casing. "UserCreated" ≠ "usercreated".

## Topic Declaration
```go
var UserCreated = pubsub.NewTopic[*UserCreatedEvent]("UserCreated", pubsub.TopicConfig{
    DeliveryGuarantee: pubsub.AtLeastOnce,
})
```

## Subscription
```go
var _ = pubsub.NewSubscription(publisher.UserCreated, "send-welcome-email",
    pubsub.SubscriptionConfig[*publisher.UserCreatedEvent]{
        Handler: handleUserCreated,
    },
)
```

## Idempotency (at-least-once delivery — MANDATORY)
```go
func handleUserCreated(ctx context.Context, event *UserCreatedEvent) error {
    if alreadyProcessed(ctx, event.EventID) { return nil }
    // process ...
    markProcessed(ctx, event.EventID)
    return nil
}
```
