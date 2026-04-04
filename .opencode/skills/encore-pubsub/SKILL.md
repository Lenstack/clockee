---
name: encore-pubsub
description: Encore.go Pub/Sub patterns — topic declaration, idempotent subscribers, at-least-once
license: MIT
compatibility: opencode
---

# Encore.go Pub/Sub Skill

## CRITICAL RULE (from production failures)

Topic name casing MUST match exactly between publisher and subscriber.
Encore does NOT normalise casing. "UserCreated" ≠ "usercreated".

## Topic Declaration

```go
// publisher service
var UserCreated = pubsub.NewTopic[*UserCreatedEvent]("UserCreated", pubsub.TopicConfig{
    DeliveryGuarantee: pubsub.AtLeastOnce,
})
```

## Subscriber (idempotency is mandatory for at-least-once)

```go
var _ = pubsub.NewSubscription(publisher.UserCreated, "send-welcome-email",
    pubsub.SubscriptionConfig[*publisher.UserCreatedEvent]{
        Handler: func(ctx context.Context, event *publisher.UserCreatedEvent) error {
            // MANDATORY: check idempotency key before processing
            if already, _ := isProcessed(ctx, event.EventID); already { return nil }
            if err := sendWelcomeEmail(ctx, event); err != nil { return err }
            return markProcessed(ctx, event.EventID)
        },
    },
)
```

## Testing Pub/Sub

```go
func TestUserCreated_PublishesEvent(t *testing.T) {
    ctx := context.Background()
    et.MockPubSub(ctx) // captures published events
    // ... trigger action that publishes ...
    msgs := pubsub.TopicMessages(ctx, UserCreated)
    require.Len(t, msgs, 1)
    require.Equal(t, expectedUserID, msgs[0].UserID)
}
```
