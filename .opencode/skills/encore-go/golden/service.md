---
name: encore-go-service
summary: "Encore service declaration pattern — server struct, init, package-level resources."
token_hint: full
---

# Golden Template — Encore Service Declaration

## Service Structure

```go
package servicename

import (
    "context"

    "encore.dev/pubsub"
    "encore.dev/storage/sqldb"
    "encore.dev/beta/errs"
    "encore.dev/rlog"

    "encore.app/server/shared"
    "encore.app/server/shared/dto"
    "encore.app/server/shared/entities"
    "encore.app/server/shared/topics"
)

// Service database — one DB per service
var sqldb = sqldb.NewDatabase("servicename", sqldb.DatabaseConfig{
    Migrations: "./migrations",
})

// Pub/Sub topics this service publishes to
var EventTopic = pubsub.NewTopic[*events.ServiceEvent](
    "service-events",
    pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)

// Pub/Sub topics this service subscribes to
var _ = pubsub.NewSubscription[*topics.UserEvent](
    topics.UserEventTopic, "service-user-handler",
    pubsub.SubscriptionConfig[*topics.UserEvent]{
        Handler: func(ctx context.Context, event *topics.UserEvent) error {
            return ProcessUserEvent(ctx, event)
        },
    },
)

// Server holds service dependencies
type Server struct{}

// encore:serviceinit initializes the service
func init() {
    // Register any startup logic
}
```

## Rules

1. **One database per service** — declared as package-level `var sqldb`
2. **Topics declared at package level** — publishers and subscribers
3. **Server struct is empty** — use package-level functions or methods
4. **Import shared DTOs/entities** — never define domain types in service
5. **Use `rlog` for logging** — never `fmt.Println`
6. **Service name matches directory** — `server/servicename/` → `package servicename`
