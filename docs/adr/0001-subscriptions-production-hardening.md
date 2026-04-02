# ADR-0001: Subscriptions Service Production Hardening

## Status
Accepted

## Context
The Clockee subscriptions microservice has basic Stripe integration and plan management but lacks production-ready features including event publishing, usage tracking enforcement, pause/resume capabilities, audit logging, and webhook support. This ADR establishes the architectural foundation for production hardening.

## Decision

### 1. Database Schema Design

#### 1.1 New Tables Required

**audit_logs** - Track all subscription state changes:
```sql
CREATE TABLE audit_logs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    subscription_id     UUID,
    actor_id            UUID,
    action              TEXT NOT NULL CHECK (action IN (
        'subscription.created', 'subscription.updated', 'subscription.canceled',
        'subscription.paused', 'subscription.resumed', 'subscription.trial_started',
        'subscription.trial_ended', 'subscription.payment_failed', 'subscription.plan_changed',
        'subscription.seats_changed', 'subscription.feature_limit_checked'
    )),
    previous_state      JSONB,
    new_state           JSONB,
    metadata            JSONB DEFAULT '{}'::JSONB,
    ip_address          INET,
    user_agent          TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audit_org ON audit_logs(organization_id, created_at DESC);
CREATE INDEX idx_audit_sub ON audit_logs(subscription_id, created_at DESC);
CREATE INDEX idx_audit_action ON audit_logs(action, created_at DESC);
```

**webhooks** - Store registered webhook endpoints:
```sql
CREATE TABLE webhooks (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    url                 TEXT NOT NULL,
    secret              TEXT NOT NULL,
    events              TEXT[] NOT NULL CHECK (array_length(events, 0) > 0),
    is_active           BOOLEAN DEFAULT TRUE,
    last_triggered_at    TIMESTAMPTZ,
    failure_count       INT DEFAULT 0,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE(organization_id, url)
);

CREATE INDEX idx_webhooks_org ON webhooks(organization_id);
CREATE INDEX idx_webhooks_active ON webhooks(organization_id, is_active);
```

**subscription_history** - Historical record for billing transparency:
```sql
CREATE TABLE subscription_history (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    subscription_id    UUID NOT NULL,
    event_type          TEXT NOT NULL,
    stripe_event_id     TEXT,
    seats               INT,
    plan_id             UUID,
    status              TEXT,
    amount              NUMERIC(10,2),
    period_start        TIMESTAMPTZ,
    period_end          TIMESTAMPTZ,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sub_history_org ON subscription_history(organization_id, created_at DESC);
CREATE INDEX idx_sub_history_sub ON subscription_history(subscription_id, created_at DESC);
```

#### 1.2 Entity Enhancements

**entities/Subscription** - Add fields:
```go
type Subscription struct {
    // ... existing fields
    BillingCycle       string         `json:"billing_cycle"`
    CancelAtPeriodEnd  bool           `json:"cancel_at_period_end"`
    CanceledAt         *time.Time     `json:"canceled_at,omitempty"`
    CancelReason       *string        `json:"cancel_reason,omitempty"`
    PausedAt           *time.Time     `json:"paused_at,omitempty"`
    PausedUntil        *time.Time     `json:"paused_until,omitempty"`
}
```

**entities/Usage** - Expand with period tracking:
```go
type Usage struct {
    // ... existing fields
    LimitValue    *int       `json:"limit_value,omitempty"`
    LastResetAt   *time.Time `json:"last_reset_at,omitempty"`
}
```

**New entities/AuditLog:**
```go
type AuditLog struct {
    Id             string          `json:"id"`
    OrganizationId string          `json:"organization_id"`
    SubscriptionId *string         `json:"subscription_id,omitempty"`
    ActorId        *string         `json:"actor_id,omitempty"`
    Action         string          `json:"action"`
    PreviousState  json.RawMessage `json:"previous_state,omitempty"`
    NewState       json.RawMessage `json:"new_state,omitempty"`
    Metadata       json.RawMessage `json:"metadata,omitempty"`
    IPAddress      string          `json:"ip_address,omitempty"`
    UserAgent      string          `json:"user_agent,omitempty"`
    CreatedAt      time.Time       `json:"created_at"`
}
```

**New entities/Webhook:**
```go
type Webhook struct {
    Id              string    `json:"id"`
    OrganizationId  string    `json:"organization_id"`
    URL             string    `json:"url"`
    Secret          string    `json:"-"`
    Events          []string  `json:"events"`
    IsActive        bool      `json:"is_active"`
    LastTriggeredAt *time.Time `json:"last_triggered_at,omitempty"`
    FailureCount    int       `json:"failure_count"`
    CreatedAt       time.Time `json:"created_at"`
    UpdatedAt       time.Time `json:"updated_at"`
}
```

#### 1.3 Index Recommendations

| Table | Index | Purpose |
|-------|-------|---------|
| subscriptions | (organization_id, status) WHERE deleted_at IS NULL | Active subscription lookup |
| subscription_history | (subscription_id, created_at DESC) | Subscription timeline |
| usage_metrics | (organization_id, metric_key, period_start) | Usage queries |
| plan_features | (plan_id, feature_key) | Feature limit lookups |

---

### 2. API Design

#### 2.1 Current Endpoints Analysis

| Method | Path | Status | Gap |
|--------|------|--------|-----|
| GET | /plans | OK | Add pagination |
| POST | /plans | OK | Admin-only |
| GET | /subscription | OK | None |
| POST | /organizations/:organizationId/subscriptions/checkout | OK | None |
| POST | /organizations/:organizationId/subscriptions/portal | OK | None |
| POST | /organizations/:organizationId/subscriptions | OK | None |
| POST | /organizations/:organizationId/subscriptions/cancel | OK | None |
| POST | /organizations/:organizationId/subscriptions/refund | OK | Owner-only |
| GET | /organizations/:organizationId/invoices | OK | Add pagination |

#### 2.2 New Endpoints Required

**Pause Subscription** - Allow admins to pause during off-seasons:
```
//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/pause
type PauseSubscriptionRequest struct {
    PauseUntil time.Time `json:"pause_until" validate:"required"`
}
type PauseSubscriptionResponse struct {
    Code         int    `json:"code"`
    Message      string `json:"message"`
    PausedUntil  time.Time `json:"paused_until"`
}
```

**Resume Subscription** - Reactivate a paused subscription:
```
//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/resume
type ResumeSubscriptionResponse struct {
    Code    int    `json:"code"`
    Message string `json:"message"`
}
```

**Get Usage** - Retrieve current period usage for an organization:
```
//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/usage
type GetUsageResponse struct {
    Code     int              `json:"code"`
    Message  string           `json:"message"`
    Usage    []*entities.Usage `json:"usage"`
    Limits   map[string]int   `json:"limits"` // feature_key -> limit
}
```

**Check Feature** - Fast endpoint for feature gate checking:
```
//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/feature/:featureKey
type CheckFeatureResponse struct {
    Code         int    `json:"code"`
    Message      string `json:"message"`
    Allowed      bool   `json:"allowed"`
    CurrentUsage int    `json:"current_usage"`
    Limit        int    `json:"limit"` // 0 = unlimited
    HardLimit    bool   `json:"hard_limit"`
}
```

**Get Subscription History** - Billing transparency:
```
//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/history
type GetHistoryRequest struct {
    Limit  int    `json:"limit"`   // default 20, max 100
    Cursor string `json:"cursor"`
}
type GetHistoryResponse struct {
    Code        int                           `json:"code"`
    Message     string                        `json:"message"`
    History     []*SubscriptionHistoryItem    `json:"history"`
    NextCursor  string                        `json:"next_cursor,omitempty"`
    HasMore     bool                          `json:"has_more"`
}
```

**Create Webhook** - Register webhook endpoint:
```
//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/webhooks
type CreateWebhookRequest struct {
    URL    string   `json:"url" validate:"required,url"`
    Events []string `json:"events" validate:"required,min=1"`
}
type CreateWebhookResponse struct {
    Code     int    `json:"code"`
    Message  string `json:"message"`
    Webhook  *entities.Webhook `json:"webhook"`
    Secret   string `json:"secret"` // Only returned once on creation
}
```

**List/Delete Webhooks**:
```
//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/webhooks
//encore:api auth method=DELETE path=/organizations/:organizationId/subscriptions/webhooks/:webhookId
```

**GDPR Export** - Export all subscription data for an organization:
```
//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/export
type ExportSubscriptionDataResponse struct {
    Code         int             `json:"code"`
    Message      string          `json:"message"`
    Data         json.RawMessage `json:"data"` // Contains: subscription, invoices, usage, webhooks
}
```

#### 2.3 Request/Response DTOs

Create new DTO files in `server/shared/dto/`:
- `pause_subscription.go`
- `get_usage.go`
- `check_feature.go`
- `get_subscription_history.go`
- `create_webhook.go`
- `export_subscription_data.go`

#### 2.4 Error Response Standardization

Use Encore's built-in error codes consistently:
```go
// Error code mapping
Unauthenticated  - "unauthenticated"      - User not logged in
PermissionDenied - "permission_denied"     - Insufficient role
NotFound         - "not_found"             - Resource not found
InvalidArgument  - "invalid_argument"      - Validation failed
FailedPrecondition - "failed_precondition" - Wrong subscription state
Internal         - "internal"              - Server error
```

---

### 3. Event System Design

#### 3.1 New SubscriptionEvent Type

Create `server/shared/events/subscription.go`:
```go
package events

// Event type constants
const (
    EventSubscriptionCreated   = "subscription.created"
    EventSubscriptionUpdated   = "subscription.updated"
    EventSubscriptionCanceled   = "subscription.canceled"
    EventSubscriptionPaused     = "subscription.paused"
    EventSubscriptionResumed    = "subscription.resumed"
    EventSubscriptionTrialStart = "subscription.trial_started"
    EventSubscriptionTrialEnd   = "subscription.trial_ended"
    EventSubscriptionPaymentFailed = "subscription.payment_failed"
    EventSubscriptionPlanChange = "subscription.plan_changed"
)

// Payload types
type SubscriptionCreatedPayload struct {
    PlanID        string    `json:"plan_id"`
    PlanName      string    `json:"plan_name"`
    Seats         int       `json:"seats"`
    TrialEnd      *time.Time `json:"trial_end,omitempty"`
    PeriodStart   time.Time `json:"period_start"`
    PeriodEnd     time.Time `json:"period_end"`
}

type SubscriptionUpdatedPayload struct {
    PlanID        *string   `json:"plan_id,omitempty"`
    PlanName      *string   `json:"plan_name,omitempty"`
    Seats         *int      `json:"seats,omitempty"`
    Status        string    `json:"status"`
    PeriodStart   time.Time `json:"period_start"`
    PeriodEnd     time.Time `json:"period_end"`
}

type SubscriptionCanceledPayload struct {
    CancelAtPeriodEnd bool       `json:"cancel_at_period_end"`
    CanceledAt        time.Time  `json:"canceled_at"`
    CancelReason      *string    `json:"cancel_reason,omitempty"`
    EffectiveDate    time.Time  `json:"effective_date"`
}

type SubscriptionPausedPayload struct {
    PausedUntil time.Time `json:"paused_until"`
}

type SubscriptionPlanChangePayload struct {
    OldPlanID   string    `json:"old_plan_id"`
    OldPlanName string    `json:"old_plan_name"`
    NewPlanID   string    `json:"new_plan_id"`
    NewPlanName string    `json:"new_plan_name"`
    Proration   string    `json:"proration"` // "immediate" or "next_billing"
}

// Event struct
type SubscriptionEvent struct {
    BaseEvent
    
    SubscriptionCreated   *SubscriptionCreatedPayload   `json:"subscription_created,omitempty"`
    SubscriptionUpdated   *SubscriptionUpdatedPayload   `json:"subscription_updated,omitempty"`
    SubscriptionCanceled  *SubscriptionCanceledPayload  `json:"subscription_canceled,omitempty"`
    SubscriptionPaused    *SubscriptionPausedPayload     `json:"subscription_paused,omitempty"`
    SubscriptionResumed   *time.Time                     `json:"subscription_resumed,omitempty"`
    SubscriptionTrialStart *time.Time                   `json:"subscription_trial_start,omitempty"`
    SubscriptionTrialEnd   *time.Time                   `json:"subscription_trial_end,omitempty"`
    SubscriptionPaymentFailed *string                    `json:"subscription_payment_failed,omitempty"` // reason
    SubscriptionPlanChange *SubscriptionPlanChangePayload `json:"subscription_plan_change,omitempty"`
}
```

#### 3.2 Pub/Sub Topics to Publish

Add to `server/shared/topics/topics.go`:
```go
var SubscriptionEventTopic = pubsub.NewTopic[*events.SubscriptionEvent](
    "subscription-events",
    pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)
```

**Publish points**:
1. `handleCheckoutSessionCompleted` → `subscription.created`
2. `handleSubscriptionUpdated` → `subscription.updated`
3. `handleSubscriptionDeleted` → `subscription.canceled`
4. New `handleSubscriptionPaused` → `subscription.paused`
5. New `handleSubscriptionResumed` → `subscription.resumed`
6. `handleSubscriptionTrialWillEnd` → `subscription.trial_ended`
7. `handleInvoicePaymentFailed` → `subscription.payment_failed`
8. `UpdateSubscription` (plan change) → `subscription.plan_changed`

#### 3.3 Pub/Sub Subscriptions to Consume

**Subscribe to Scheduling Events** for usage tracking:

Create `server/subscriptions/handlers.go`:
```go
//encore:pubsub topic=scheduling-events sub=SchedulingEventHandler
func SchedulingEventHandler(ctx context.Context, event *events.SchedulingEvent) error {
    switch event.EventType {
    case events.EventAppointmentBooked:
        return handleBookingUsage(ctx, event.OrganizationID)
    case events.EventAppointmentCancelled:
        return handleBookingUsageDecrease(ctx, event.OrganizationID)
    }
    return nil
}
```

**Subscribe to Agent Events** for AI usage tracking:
```go
//encore:pubsub topic=agent-events sub=AgentEventHandler
func AgentEventHandler(ctx context.Context, event *events.AgentEvent) error {
    switch event.EventType {
    case events.EventAgentResponseGenerated:
        return handleAIConversationUsage(ctx, event.OrganizationID)
    }
    return nil
}
```

#### 3.4 Event Schema Versioning Strategy

- Use `BaseEvent.Version` field (current: 1)
- When schema changes, increment version and add migration guide
- Consumers should handle unknown versions gracefully (log warning, process with best effort)
- Document version history in code comments

---

### 4. Shared Components

#### 4.1 Existing Shared Components to Reuse

| Component | Location | Reuse Strategy |
|-----------|----------|----------------|
| `entities.Subscription` | shared/entities/subscription.go | Extend with new fields |
| `entities.Plan` | shared/entities/plan.go | Already complete |
| `entities.Usage` | shared/entities/usage.go | Extend for limits |
| `shared.ValidateStruct` | shared/validator.go | Use for all DTOs |
| `shared.PageRequest/Response` | shared/pagination.go | Use for list endpoints |
| `topics.NotificationEventTopic` | shared/topics/topics.go | Reuse for notifications |
| `topics.PaymentEventTopic` | shared/topics/topics.go | Reuse for payment events |
| `events.BaseEvent` | shared/events/base.go | Embed in new events |

#### 4.2 New Shared Components to Create

| Component | File | Purpose |
|-----------|------|---------|
| `events.SubscriptionEvent` | shared/events/subscription.go | Subscription domain events |
| `topics.SubscriptionEventTopic` | shared/topics/topics.go | New topic for subscription events |
| `entities.AuditLog` | shared/entities/audit_log.go | Audit trail entities |
| `entities.Webhook` | shared/entities/webhook.go | Webhook entity |
| `entities.SubscriptionHistory` | shared/entities/subscription_history.go | Historical billing records |

#### 4.3 Entity Enhancements Needed

1. **Subscription** - Add BillingCycle, CanceledAt, CancelReason, PausedAt, PausedUntil
2. **Usage** - Add LimitValue, LastResetAt
3. **New entities/AuditLog** - New file
4. **New entities/Webhook** - New file  
5. **New entities/SubscriptionHistory** - New file

---

### 5. Integration Points

#### 5.1 Service Interaction Diagram

```
┌─────────────────┐      ┌────────────────────┐      ┌─────────────────┐
│   Frontend      │─────▶│  Subscriptions     │─────▶│    Payments     │
│   (React)       │◀─────│    Service         │◀─────│    (Stripe)     │
└─────────────────┘      └─────────┬──────────┘      └─────────────────┘
                                 │
                                 │ Pub: subscription-events
                                 ▼
                        ┌────────────────────┐
                        │   Scheduling       │
                        │   Service          │◀─── Sub: scheduling-events
                        └────────────────────┘
                                 │
                                 │ Pub: usage-events (when limit reached)
                                 ▼
                        ┌────────────────────┐
                        │  Notifications     │
                        │    Service         │
                        └────────────────────┘
```

#### 5.2 Key Scenarios

**Scenario 1: New Subscription Checkout**
```
Frontend → CreateCheckoutSession → Stripe Checkout → StripeWebhook
→ handleCheckoutSessionCompleted → INSERT subscription
→ INSERT audit_log (subscription.created)
→ Publish subscription.created event
→ Subscribe: SchedulingService (enables booking features)
```

**Scenario 2: Usage Tracking**
```
Customer books appointment → SchedulingService.Publish(SchedulingEvent)
→ SubscriptionService.SchedulingEventHandler
→ INSERT usage_metrics (+1 booking)
→ Check limit: If approaching → Publish usage.limit.approaching
→ Check limit: If exceeded → Return error to SchedulingService
```

**Scenario 3: Plan Upgrade**
```
Frontend → UpdateSubscription (new plan) → Stripe API update
→ UPDATE subscription, INSERT audit_log
→ Publish subscription.plan_changed event
→ Subscribe: All services (refresh feature flags)
```

#### 5.3 Transaction Boundaries

| Operation | Transaction Scope | External Calls |
|-----------|-------------------|----------------|
| CreateCheckoutSession | Local DB tx | Stripe API |
| UpdateSubscription | Local DB tx | Stripe API |
| CancelSubscription | Local DB tx | Stripe API |
| StripeWebhook handlers | Local DB tx | None (async) |
| PauseSubscription | Local DB tx | Stripe API |

**Important**: Never wrap external API calls (Stripe) in the same transaction as local DB writes. Use this pattern:
```go
tx, _ := db.Begin(ctx)
// ... local DB operations ...
if err := tx.Commit(); err != nil { ... }

// Now call Stripe (outside transaction)
stripeClient.V1Subscriptions.Update(...)
```

---

### 6. Security & Compliance

#### 6.1 API Key Auth for Admin Operations

Add a separate auth method for admin-only endpoints using API keys:
```go
//encore:api auth method=APIKey path=/admin/subscriptions
// For: GetAllSubscriptions, CreatePlan, etc.
```

Secret configuration:
```go
var secrets struct {
    // ... existing
    AdminAPIKey string //encore:secret
}
```

#### 6.2 CSRF Protection

Encore handles CSRF automatically for API endpoints. Raw endpoints (webhooks) must validate origin/signature:
```go
func StripeWebhook(w http.ResponseWriter, req *http.Request) {
    // Already validates Stripe signature - secure
}
```

For custom webhooks, generate HMAC-SHA256 signatures:
```go
func (w *Webhook) Sign(payload []byte) string {
    h := hmac.New(sha256.New, []byte(w.Secret))
    h.Write(payload)
    return hex.EncodeToString(h.Sum(nil))
}
```

#### 6.3 GDPR Data Export

Implement `ExportSubscriptionData` endpoint:
```go
func ExportSubscriptionData(ctx context.Context, orgID string) (*ExportResponse, error) {
    data := map[string]interface{}{
        "subscription":    fetchSubscription(orgID),
        "invoices":       fetchInvoices(orgID),
        "usage_metrics":  fetchUsageMetrics(orgID),
        "webhooks":       fetchWebhooks(orgID),
        "audit_logs":     fetchAuditLogs(orgID),
        "exported_at":    time.Now().UTC(),
    }
    return &ExportResponse{Data: toJSON(data)}, nil
}
```

Add corresponding DELETE endpoint (right to be forgotten):
```go
//encore:api auth method=DELETE path=/organizations/:organizationId/subscriptions
// Soft-delete: UPDATE subscriptions SET deleted_at = NOW()
// Also delete all related records via cascade
```

---

### 7. Implementation Order

#### Phase 1: Core Infrastructure (Week 1-2)
1. **Database migrations**
   - Add audit_logs table
   - Add webhooks table
   - Add subscription_history table
   - Add new columns to existing tables

2. **Entity updates**
   - Update entities/Subscription
   - Update entities/Usage
   - Create entities/AuditLog
   - Create entities/Webhook
   - Create entities/SubscriptionHistory

3. **DTOs**
   - Create all new DTO files

4. **API endpoints (basic)**
   - GET /usage
   - GET /feature/:key
   - GET /history

#### Phase 2: Event-Driven Features (Week 2-3)
1. **Events**
   - Create events/subscription.go (SubscriptionEvent)
   - Add SubscriptionEventTopic to topics.go

2. **Publishers**
   - Update webhook handlers to publish events
   - Add publish calls to subscription CRUD operations

3. **Consumers**
   - Create SchedulingEventHandler (usage tracking)
   - Create AgentEventHandler (AI usage)

4. **Pause/Resume**
   - POST /pause
   - POST /resume

#### Phase 3: Billing Enhancements (Week 3-4)
1. **Webhooks**
   - POST /webhooks
   - GET /webhooks
   - DELETE /webhooks/:id
   - Webhook delivery worker (background job)

2. **Audit Logging**
   - Add audit_log inserts to all subscription operations
   - Include IP/user agent where available

3. **History**
   - Insert records on status changes
   - Pagination for history endpoint

#### Phase 4: Observability (Week 4-5)
1. **Monitoring**
   - Add metrics for webhook delivery success rate
   - Add metrics for usage limit warnings
   - Add metrics for failed payments

2. **Logging**
   - Structured logging for all operations
   - Include correlation IDs

3. **Alerts**
   - Failed webhook delivery > 5%
   - Payment failure spike

---

### 8. Code Organization

#### 8.1 File Structure Within Subscriptions Service

```
server/subscriptions/
├── server.go              # Main API handlers
├── handlers.go            # Pub/Sub event handlers
├── services.go            # Business logic (optional layer)
├── repository.go          # Database operations (optional layer)
├── webhooks.go            # External webhook delivery
├── migrations/
│   └── 1_subscriptions.up.sql
├── encore.gen.go          # Generated (DO NOT EDIT)
└── README.md              # Service documentation
```

#### 8.2 Layer Separation

**Option A: Flat (Current)** - All in server.go
- Pros: Simple, fewer files
- Cons: Harder to test, growing file

**Option B: Layered (Recommended)**:
```
handlers.go     # Encore API entry points, validation
services.go    # Business logic, orchestration
repository.go  # SQL queries, transactions
```

**Implementation**: Gradually refactor by extracting:
1. Extract webhook handlers → `handlers.go`
2. Extract event publishers → `services.go`
3. Extract DB queries → `repository.go`

---

## Consequences

### Positive
- Complete audit trail for subscription changes
- Event-driven architecture enables other services to react to subscription changes
- Usage tracking integrates with scheduling for limit enforcement
- Webhooks enable third-party integrations
- GDPR compliance with data export/delete

### Negative / Trade-offs
- Additional database tables increase complexity
- Event publishing adds latency to webhook handlers
- Need to maintain backward compatibility for events
- Webhook delivery requires background worker (additional infrastructure)

### Risks
- Event schema changes require coordinated deploys
- Usage tracking race conditions with high concurrency
- Webhook delivery failures need retry logic
- Stripe API rate limits during bulk operations

### Alternatives Considered

1. **External audit service** - Rejected: Adds latency, requires sync
2. **No event publishing** - Rejected: Prevents other services from reacting
3. **Sync usage tracking** - Rejected: Too slow for high-volume booking
4. **Managed webhooks** - Rejected: Cost, less control

---

## Dependencies

- Encore documentation on Pub/Sub
- Stripe API reference for subscription management
- PostgreSQL JSONB best practices
- Existing patterns in `shared/` packages
