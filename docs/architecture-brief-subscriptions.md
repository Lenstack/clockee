# Architecture Brief: Subscriptions Service Production Hardening

## Overview
Production hardening of the subscriptions microservice requires database schema additions, new API endpoints, event-driven architecture, and security enhancements.

---

## 1. Database Schema Design

### New Tables

| Table | Purpose | Key Fields |
|-------|---------|------------|
| `audit_logs` | Track all subscription state changes | organization_id, subscription_id, action, previous_state, new_state |
| `webhooks` | Store registered webhook endpoints | organization_id, url, secret, events, is_active |
| `subscription_history` | Historical billing records | organization_id, subscription_id, event_type, seats, amount, period_start, period_end |

### New Columns (Existing Tables)

| Table | Column | Type | Purpose |
|-------|--------|------|---------|
| subscriptions | billing_cycle | TEXT | monthly/yearly |
| subscriptions | canceled_at | TIMESTAMPTZ | When canceled |
| subscriptions | cancel_reason | TEXT | Cancellation reason |
| subscriptions | paused_at | TIMESTAMPTZ | When paused |
| subscriptions | paused_until | TIMESTAMPTZ | Pause duration |
| usage_metrics | limit_value | INT | Plan limit |
| usage_metrics | last_reset_at | TIMESTAMPTZ | Last reset time |

### Index Recommendations

```sql
-- Audit logs queries
CREATE INDEX idx_audit_org ON audit_logs(organization_id, created_at DESC);
CREATE INDEX idx_audit_action ON audit_logs(action, created_at DESC);

-- Webhook lookups
CREATE INDEX idx_webhooks_active ON webhooks(organization_id, is_active);

-- History pagination
CREATE INDEX idx_sub_history_org ON subscription_history(organization_id, created_at DESC);
```

---

## 2. API Design

### New Endpoints to Implement

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/organizations/:orgId/subscriptions/pause` | admin/owner | Pause subscription |
| POST | `/organizations/:orgId/subscriptions/resume` | admin/owner | Resume subscription |
| GET | `/organizations/:orgId/subscriptions/usage` | admin/owner | Get usage metrics |
| GET | `/organizations/:orgId/subscriptions/feature/:featureKey` | system | Check feature allowed |
| GET | `/organizations/:orgId/subscriptions/history` | admin/owner | Billing history |
| POST | `/organizations/:orgId/subscriptions/webhooks` | admin/owner | Register webhook |
| GET | `/organizations/:orgId/subscriptions/webhooks` | admin/owner | List webhooks |
| DELETE | `/organizations/:orgId/subscriptions/webhooks/:webhookId` | admin/owner | Delete webhook |
| GET | `/organizations/:orgId/subscriptions/export` | admin/owner | GDPR export |

### DTOs to Create

Files in `server/shared/dto/`:
- `pause_subscription.go` - PauseSubscriptionRequest/Response
- `get_usage.go` - GetUsageRequest/Response
- `check_feature.go` - CheckFeatureRequest/Response  
- `get_subscription_history.go` - GetHistoryRequest/Response
- `create_webhook.go` - CreateWebhookRequest/Response
- `export_subscription_data.go` - ExportRequest/Response

### Error Response Standardization

Use Encore error codes consistently:
- `errs.Unauthenticated` - Not logged in
- `errs.PermissionDenied` - Insufficient role
- `errs.NotFound` - Resource missing
- `errs.InvalidArgument` - Validation failed
- `errs.FailedPrecondition` - Wrong subscription state
- `errs.Internal` - Server error

---

## 3. Event System Design

### New Event Type: SubscriptionEvent

File: `server/shared/events/subscription.go`

```go
// Event type constants
const (
    EventSubscriptionCreated = "subscription.created"
    EventSubscriptionUpdated = "subscription.updated"
    EventSubscriptionCanceled = "subscription.canceled"
    EventSubscriptionPaused = "subscription.paused"
    EventSubscriptionResumed = "subscription.resumed"
    EventSubscriptionTrialStart = "subscription.trial_started"
    EventSubscriptionTrialEnd = "subscription.trial_ended"
    EventSubscriptionPaymentFailed = "subscription.payment_failed"
    EventSubscriptionPlanChange = "subscription.plan_changed"
)

// Event struct with payloads
type SubscriptionEvent struct {
    BaseEvent
    SubscriptionCreated *SubscriptionCreatedPayload `json:"subscription_created,omitempty"`
    SubscriptionUpdated *SubscriptionUpdatedPayload `json:"subscription_updated,omitempty"`
    // ... other payload fields
}
```

### New Topic

File: `server/shared/topics/topics.go`

```go
var SubscriptionEventTopic = pubsub.NewTopic[*events.SubscriptionEvent](
    "subscription-events",
    pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)
```

### Event Publishers

Publish from these locations:
1. `handleCheckoutSessionCompleted` → `subscription.created`
2. `handleSubscriptionUpdated` → `subscription.updated`
3. `handleSubscriptionDeleted` → `subscription.canceled`
4. New pause endpoint → `subscription.paused`
5. New resume endpoint → `subscription.resumed`
6. `handleSubscriptionTrialWillEnd` → `subscription.trial_ended`
7. `handleInvoicePaymentFailed` → `subscription.payment_failed`
8. `UpdateSubscription` → `subscription.plan_changed`

### Event Consumers (Subscriptions Service)

File: `server/subscriptions/handlers.go`

```go
//encore:pubsub topic=scheduling-events sub=SchedulingEventHandler
func SchedulingEventHandler(ctx context.Context, event *events.SchedulingEvent) error {
    // When appointment booked → increment usage_metrics
    // When canceled → decrement usage_metrics
    return nil
}

//encore:pubsub topic=agent-events sub=AgentEventHandler  
func AgentEventHandler(ctx context.Context, event *events.AgentEvent) error {
    // When AI response generated → increment ai_conversations_per_month
    return nil
}
```

---

## 4. Shared Components

### Entities to Update/Create

| Entity | File | Changes |
|--------|------|---------|
| Subscription | shared/entities/subscription.go | Add BillingCycle, CanceledAt, CancelReason, PausedAt, PausedUntil |
| Usage | shared/entities/usage.go | Add LimitValue, LastResetAt |
| AuditLog | shared/entities/audit_log.go | **NEW** |
| Webhook | shared/entities/webhook.go | **NEW** |
| SubscriptionHistory | shared/entities/subscription_history.go | **NEW** |

---

## 5. Integration Points

### Service Interactions

```
Subscriptions → Stripe (checkout, portal, webhooks)
Subscriptions → Scheduling (consume events, publish usage)
Subscriptions → Notifications (trial ending alerts)
```

### Transaction Patterns

```go
// CORRECT: Local DB first, then external API
tx, _ := db.Begin(ctx)
// ... local DB operations ...
tx.Commit()

// Now call external service (outside transaction)
stripeClient.V1Subscriptions.Update(...)
```

---

## 6. Security & Compliance

### API Key Auth for Admin

```go
//encore:api auth method=APIKey path=/admin/subscriptions
func AdminGetAllSubscriptions(ctx context.Context) (*Response, error) { ... }
```

### GDPR Export

```go
//encore:api auth method=GET path=/organizations/:orgId/subscriptions/export
func ExportSubscriptionData(ctx context.Context, orgID string) (*ExportResponse, error) {
    // Returns: subscription, invoices, usage, webhooks, audit_logs
}
```

### Webhook Signatures

```go
func (w *Webhook) Sign(payload []byte) string {
    h := hmac.New(sha256.New, []byte(w.Secret))
    h.Write(payload)
    return hex.EncodeToString(h.Sum(nil))
}
```

---

## 7. Implementation Order

### Phase 1: Core Infrastructure
- [ ] Database migrations (audit_logs, webhooks, subscription_history)
- [ ] Entity updates
- [ ] DTO creation
- [ ] Basic API endpoints (usage, feature check, history)

### Phase 2: Event-Driven Features  
- [ ] Create SubscriptionEvent type
- [ ] Add SubscriptionEventTopic
- [ ] Update publishers in webhook handlers
- [ ] Create event consumers (usage tracking)
- [ ] Pause/Resume endpoints

### Phase 3: Billing Enhancements
- [ ] Webhook CRUD endpoints
- [ ] Webhook delivery worker
- [ ] Audit logging
- [ ] History pagination

### Phase 4: Observability
- [ ] Metrics for webhook delivery
- [ ] Metrics for usage limits
- [ ] Alerts configuration

---

## 8. Code Organization

### File Structure

```
server/subscriptions/
├── server.go           # API handlers
├── handlers.go        # Pub/Sub consumers
├── services.go         # Business logic (create if needed)
├── repository.go      # SQL queries (create if needed)
├── migrations/
│   └── 1_subscriptions.up.sql
└── encore.gen.go
```

### Layer Separation (Recommended)

1. **handlers.go** - Encore API entry points, validation
2. **services.go** - Business logic, orchestration, event publishing
3. **repository.go** - SQL queries, transactions

---

## Patterns to Apply

- **API Design**: Follow `skill:api-design` URL conventions, pagination, versioning
- **Database**: Follow `skill:database-patterns` for migrations, indexes, constraints
- **Error Handling**: Use `skill:error-handling` for consistent error responses
- **Testing**: Follow `skill:testing-strategy` - every public function has a test
- **Security**: Follow `skill:security-hardening` for auth, CSRF, secrets
- **Observability**: Follow `skill:observability` for logging, tracing

---

## Files to Create/Modify

### New Files
- `docs/adr/0001-subscriptions-production-hardening.md` (DONE)
- `server/shared/entities/audit_log.go`
- `server/shared/entities/webhook.go`
- `server/shared/entities/subscription_history.go`
- `server/shared/events/subscription.go`
- `server/shared/dto/pause_subscription.go`
- `server/shared/dto/get_usage.go`
- `server/shared/dto/check_feature.go`
- `server/shared/dto/get_subscription_history.go`
- `server/shared/dto/create_webhook.go`
- `server/shared/dto/export_subscription_data.go`
- `server/subscriptions/migrations/2_subscriptions_audit.up.sql`
- `server/subscriptions/migrations/3_subscriptions_webhooks.up.sql`
- `server/subscriptions/handlers.go`

### Modified Files
- `server/shared/entities/subscription.go` - Add fields
- `server/shared/entities/usage.go` - Add fields
- `server/shared/topics/topics.go` - Add SubscriptionEventTopic
- `server/subscriptions/server.go` - Add new endpoints
