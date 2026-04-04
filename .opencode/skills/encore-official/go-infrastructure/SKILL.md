---
name: encore-go-infrastructure
description: Declare infrastructure with Encore Go.
summary: "Databases, Pub/Sub, cron jobs, object storage, secrets, config values — all at package level."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore Go Infrastructure Declaration

## Critical Rule

**All infrastructure must be declared at package level, not inside functions.**

## Databases (PostgreSQL)

```go
import "encore.dev/storage/sqldb"

// CORRECT: Package level
var db = sqldb.NewDatabase("userdb", sqldb.DatabaseConfig{
    Migrations: "./migrations",
})
```

## Pub/Sub

### Topics

```go
import "encore.dev/pubsub"

type OrderCreatedEvent struct {
    OrderID string `json:"order_id"`
    UserID  string `json:"user_id"`
    Total   int    `json:"total"`
}

var OrderCreated = pubsub.NewTopic[*OrderCreatedEvent]("order-created", pubsub.TopicConfig{
    DeliveryGuarantee: pubsub.AtLeastOnce,
})
```

### Publishing

```go
msgID, err := events.OrderCreated.Publish(ctx, &events.OrderCreatedEvent{
    OrderID: "123", UserID: "user-456", Total: 9999,
})
```

### Subscriptions

```go
var _ = pubsub.NewSubscription(events.OrderCreated, "send-confirmation-email",
    pubsub.SubscriptionConfig[*OrderCreatedEvent]{
        Handler: sendConfirmationEmail,
    },
)

func sendConfirmationEmail(ctx context.Context, event *events.OrderCreatedEvent) error {
    // Send email...
    return nil
}
```

### Topic References

```go
ref := pubsub.TopicRef[pubsub.Publisher[*OrderCreatedEvent]](OrderCreated)
```

## Cron Jobs

```go
import "encore.dev/cron"

var _ = cron.NewJob("cleanup-sessions", cron.JobConfig{
    Title:    "Clean up expired sessions",
    Schedule: "0 * * * *",
    Endpoint: CleanupExpiredSessions,
})

//encore:api private
func CleanupExpiredSessions(ctx context.Context) error {
    return nil
}
```

### Schedule Formats

| Format | Example | Description |
|--------|---------|-------------|
| Cron expression | `"0 9 * * 1"` | 9am every Monday |
| Every interval | `"every 1h"` | Every hour |

## Object Storage

```go
import "encore.dev/storage/objects"

var Uploads = objects.NewBucket("user-uploads", objects.BucketConfig{})
var PublicAssets = objects.NewBucket("public-assets", objects.BucketConfig{Public: true})
```

### Operations

```go
// Upload
writer := Uploads.Upload(ctx, "path/to/file.jpg")
io.Copy(writer, dataReader)
writer.Close()

// Download
reader := Uploads.Download(ctx, "path/to/file.jpg")
defer reader.Close()
data, _ := io.ReadAll(reader)

// Signed URLs
url, _ := Uploads.SignedUploadURL(ctx, "avatar.jpg", objects.WithTTL(2*time.Hour))
```

## Secrets

```go
var secrets struct {
    SendGridAPIKey string
    SMTPPassword   string
}

func sendEmail() error {
    apiKey := secrets.SendGridAPIKey
    // ...
}
```

```bash
encore secret set --type prod SendGridAPIKey
```

## Config Values

```go
import "encore.dev/config"

var cfg struct {
    MaxRetries config.Int
    BaseURL    config.String
    Debug      config.Bool
}
```

## Guidelines

- Infrastructure declarations MUST be at package level
- Use descriptive names for resources
- Keep migrations sequential and numbered
- Subscription handlers must be idempotent (at-least-once delivery)
- Secrets are accessed by calling them as functions
- Cron endpoints should be `private`
- Each service typically has its own database
