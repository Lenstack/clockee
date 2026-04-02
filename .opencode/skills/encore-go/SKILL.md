---
name: encore-go
description: Encore.go production best practices and patterns
compatibility: opencode
metadata:
  audience: backend-developers
  workflow: backend
  tags: [go, encore, backend, api, database]
---

# Encore.go Production Skill

## Core Philosophy
Encore is a backend framework where infrastructure is declared as Go code.
Never bypass Encore abstractions. Never use raw net/http, database/sql, or os.Getenv.

## Service Declaration
```go
//encore:service
type ProductService struct {
    db    *sqldb.Database
    cache *redisCacheWrapper  // your own wrapper around encore secrets
}

func initProductService() (*ProductService, error) {
    return &ProductService{db: &sqldb.Database{}}, nil
}
```

## API Endpoint Patterns
```go
// Public endpoint
//encore:api public method=GET path=/products/:id
func (s *ProductService) GetProduct(ctx context.Context, id string) (*Product, error) {}

// Auth-required endpoint
//encore:api auth method=POST path=/products
func (s *ProductService) CreateProduct(ctx context.Context, req *CreateProductRequest) (*Product, error) {}

// Private (service-to-service only)
//encore:api private method=POST path=/products/internal/sync
func (s *ProductService) SyncInternal(ctx context.Context, req *SyncRequest) (*SyncResult, error) {}
```

## Database Patterns
```go
var db = sqldb.NewDatabase("products", sqldb.DatabaseConfig{
    Migrations: "./migrations",
})

// Single row
func (s *ProductService) getByID(ctx context.Context, id string) (*Product, error) {
    var p Product
    err := db.QueryRow(ctx, `SELECT id, name, price FROM products WHERE id = $1`, id).
        Scan(&p.ID, &p.Name, &p.Price)
    if errors.Is(err, sql.ErrNoRows) {
        return nil, errs.B().Code(errs.NotFound).Msg("product not found").Err()
    }
    return &p, err
}

// Batch insert
func (s *ProductService) bulkInsert(ctx context.Context, products []*Product) error {
    tx, err := db.Begin(ctx)
    if err != nil { return err }
    defer tx.Rollback()
    // ... batch upsert logic
    return tx.Commit()
}
```

## Error Handling
```go
import "encore.dev/beta/errs"

// Map all errors explicitly
func mapDBError(err error) error {
    switch {
    case errors.Is(err, sql.ErrNoRows): return errs.B().Code(errs.NotFound).Err()
    case isUniqueViolation(err):        return errs.B().Code(errs.AlreadyExists).Err()
    default:                            return errs.B().Code(errs.Internal).Cause(err).Err()
    }
}
```

## Pub/Sub Pattern
```go
var OrderPlaced = pubsub.NewTopic[*OrderEvent]("order-placed", pubsub.TopicConfig{
    DeliveryGuarantee: pubsub.AtLeastOnce,
})

var _ = pubsub.NewSubscription(OrderPlaced, "send-confirmation", pubsub.SubscriptionConfig{
    Handler: func(ctx context.Context, event *OrderEvent) error {
        return sendConfirmationEmail(ctx, event)
    },
})
```

## Secrets
```go
var secrets struct {
    StripeKey    string
    SendGridKey  string
}
// Access: secrets.StripeKey  (Encore resolves at runtime)
```

## Migration Conventions
```sql
-- migrations/001_create_products.up.sql
CREATE TABLE products (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL,
    price      NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_products_created_at ON products(created_at DESC);
```

## Learned in Production

- 2026-04-02: Always use `context.Background()` with `context.WithTimeout` when spawning goroutines for async operations to prevent goroutine leaks. This was discovered when fixing the subscriptions service event consumer context issue.

- 2026-04-02: Encore secrets pattern `var secrets struct { StripeKey string }` is correct and consistent across services (same pattern used in auth service).

- 2026-04-02: Event-driven inter-service communication via pub/sub is the correct pattern for subscriptions -> payments and scheduling -> subscriptions. Publish lifecycle events to PaymentEventTopic, consume from SchedulingEventTopic for usage tracking.

- 2026-04-02: Always add nil pointer checks for all Stripe webhook handlers before dereferencing webhook events. Webhook payloads can be malformed or nil.


