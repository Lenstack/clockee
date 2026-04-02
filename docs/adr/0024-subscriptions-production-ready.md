# ADR-0024: Subscriptions Microservice Production-Ready Implementation

## Status

Accepted

## Context

The subscriptions microservice (`/server/subscriptions/`) is currently functional but lacks several capabilities required for production deployment. The existing implementation has:

- **Database**: Core tables for plans, subscriptions, usage_metrics, payouts
- **API Endpoints**: Basic CRUD for plans, subscriptions, Stripe integration
- **Stripe Integration**: Webhooks, checkout, portal, refunds
- **Usage Tracking**: DB trigger for bookings_per_month

However, the following gaps prevent production readiness:

1. **Event Publishing**: Only trial_ending notification is published; missing events for subscription lifecycle changes (created, updated, canceled, paused, resumed)
2. **Event Consuming**: Subscriptions service doesn't consume any events; should consume scheduling events for usage tracking
3. **Missing Endpoints**: Pause/Resume, Usage Check, Feature Availability, Change History, Webhook Registration, Health Checks
4. **Tests**: No test coverage exists
5. **Error Handling**: Inconsistent error formats across endpoints

This ADR defines the comprehensive implementation plan to make the subscriptions service production-ready.

## Decision

The implementation will proceed in 5 phases with specific deliverables for each phase.

### Phase 1: Core Infrastructure (Error Handling, Tests)

#### 1.1 Standardize Error Responses

Current endpoints return errors with varying formats. We will enforce consistent Encore error responses:

```go
// All endpoints use Encore's built-in error handling via errs package
// No custom error response DTOs needed - Encore handles this automatically
// Just ensure consistent error codes and messages

// Error code mapping:
const (
    ErrUnauthenticated   = errs.Unauthenticated
    ErrPermissionDenied   = errs.PermissionDenied  
    ErrNotFound           = errs.NotFound
    ErrInvalidArgument    = errs.InvalidArgument
    ErrFailedPrecondition = errs.FailedPrecondition
    ErrInternal           = errs.Internal
)
```

**Files to modify:**
- `/server/subscriptions/server.go` - Ensure all endpoints return consistent error codes
- **Acceptance Criteria**: All 11 existing endpoints return Encore error format consistently

#### 1.2 Add Unit Tests

Create test files following Go testing patterns:

```go
// /server/subscriptions/subscriptions_test.go
package subscriptions

import (
    "testing"
    "encore.app/server/shared/dto"
)

// Test subscription state transitions
func TestSubscriptionStateTransitions(t *testing.T) {
    // Test valid transitions: active -> canceled, active -> paused -> resumed
    // Test invalid transitions: canceled -> active (should fail)
}

// Test plan limit enforcement  
func TestPlanLimitEnforcement(t *testing.T) {
    // Test bookings_per_month limit blocking when exceeded
    // Test staff_members limit in checkout
}
```

**Files to create:**
- `/server/subscriptions/subscriptions_test.go`
- `/server/subscriptions/webhook_handler_test.go`

**Acceptance Criteria**: Minimum 80% coverage on core business logic

---

### Phase 2: Event Publishing

#### 2.1 Define New Subscription Event Types

Add to `shared/events/types.go`:

```go
// ── Subscription ─────────────────────────────────────────────────────────────
const (
    EventSubscriptionCreated   = "subscription.created"
    EventSubscriptionUpdated   = "subscription.updated"
    EventSubscriptionCanceled   = "subscription.canceled"
    EventSubscriptionPaused     = "subscription.paused"
    EventSubscriptionResumed   = "subscription.resumed"
    EventSubscriptionTrialEnding = "subscription.trial_ending"
)
```

#### 2.2 Define Subscription Event Payloads

Create `shared/events/subscription.go`:

```go
package events

import (
    "time"
)

type SubscriptionCreatedPayload struct {
    SubscriptionID       string    `json:"subscription_id"`
    OrganizationID       string    `json:"organization_id"`
    PlanID               string    `json:"plan_id"`
    PlanName             string    `json:"plan_name"`
    StripeSubscriptionID string   `json:"stripe_subscription_id"`
    Status               string    `json:"status"`
    Seats                int       `json:"seats"`
    PeriodStart          time.Time `json:"period_start"`
    PeriodEnd            time.Time `json:"period_end"`
    TrialEnd             *time.Time `json:"trial_end,omitempty"`
}

type SubscriptionUpdatedPayload struct {
    SubscriptionID       string    `json:"subscription_id"`
    OrganizationID       string    `json:"organization_id"`
    PlanID               string    `json:"plan_id"`
    PlanName             string    `json:"plan_name"`
    PreviousStatus       string    `json:"previous_status"`
    NewStatus            string    `json:"new_status"`
    ChangeType           string    `json:"change_type"` // "plan_upgrade", "plan_downgrade", "seats_changed"
    Seats                int       `json:"seats"`
}

type SubscriptionCanceledPayload struct {
    SubscriptionID       string    `json:"subscription_id"`
    OrganizationID       string    `json:"organization_id"`
    CanceledAt           time.Time `json:"canceled_at"`
    CancelReason         string    `json:"cancel_reason"`
    CancelAtPeriodEnd    bool      `json:"cancel_at_period_end"`
    EffectiveDate        time.Time `json:"effective_date"` // period_end if cancel_at_period_end
}

type SubscriptionPausedPayload struct {
    SubscriptionID       string    `json:"subscription_id"`
    OrganizationID       string    `json:"organization_id"`
    PausedAt             time.Time `json:"paused_at"`
    ResumeDate           *time.Time `json:"resume_date,omitempty"`
}

type SubscriptionResumedPayload struct {
    SubscriptionID       string    `json:"subscription_id"`
    OrganizationID       string    `json:"organization_id"`
    ResumedAt            time.Time `json:"resumed_at"`
}

type SubscriptionEvent struct {
    BaseEvent
    
    SubscriptionCreated   *SubscriptionCreatedPayload   `json:"subscription_created,omitempty"`
    SubscriptionUpdated   *SubscriptionUpdatedPayload   `json:"subscription_updated,omitempty"`
    SubscriptionCanceled *SubscriptionCanceledPayload  `json:"subscription_canceled,omitempty"`
    SubscriptionPaused   *SubscriptionPausedPayload    `json:"subscription_paused,omitempty"`
    SubscriptionResumed  *SubscriptionResumedPayload    `json:"subscription_resumed,omitempty"`
}
```

#### 2.3 Add Subscription Event Topic

Update `shared/topics/topics.go`:

```go
var SubscriptionEventTopic = pubsub.NewTopic[*events.SubscriptionEvent](
    "subscription-events",
    pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce},
)
```

#### 2.4 Implement Event Publishing

Add helper functions in `server/subscriptions/events.go`:

```go
package subscriptions

import (
    "encore.app/server/shared/events"
    "encore.app/server/shared/topics"
    "encore.dev/rlog"
)

// publishSubscriptionEvent publishes an event to the subscription events topic
func publishSubscriptionEvent(ctx context.Context, event *events.SubscriptionEvent) error {
    _, err := topics.SubscriptionEventTopic.Publish(ctx, event)
    if err != nil {
        rlog.Error("failed to publish subscription event", "error", err, "event_type", event.EventType)
        return err
    }
    rlog.Info("published subscription event", "event_type", event.EventType)
    return nil
}
```

#### 2.5 Integrate Publishing into Existing Handlers

Modify webhook handlers to publish events:

**In `handleCheckoutSessionCompleted`** - publish `subscription.created`:
```go
// After successful subscription creation
err = publishSubscriptionEvent(ctx, &events.SubscriptionEvent{
    BaseEvent: events.BaseEvent{
        EventID:   uuid.NewString(),
        EventType: events.EventSubscriptionCreated,
        Timestamp: time.Now(),
    },
    SubscriptionCreated: &events.SubscriptionCreatedPayload{
        SubscriptionID:       subID,
        OrganizationID:       organizationID,
        PlanID:               planID,
        StripeSubscriptionID: subscription.ID,
        Status:               string(subscription.Status),
        Seats:                int(subscription.Items.Data[0].Quantity),
        PeriodStart:          time.Unix(subscription.Items.Data[0].CurrentPeriodStart, 0),
        PeriodEnd:            time.Unix(subscription.Items.Data[0].CurrentPeriodEnd, 0),
        TrialEnd:             trialEnd,
    },
})
```

**In `handleSubscriptionUpdated`** - publish `subscription.updated`:
```go
err = publishSubscriptionEvent(ctx, &events.SubscriptionEvent{
    BaseEvent: events.BaseEvent{...},
    SubscriptionUpdated: &events.SubscriptionUpdatedPayload{...},
})
```

**In `handleSubscriptionDeleted`** - publish `subscription.canceled`:
```go
err = publishSubscriptionEvent(ctx, &events.SubscriptionEvent{
    BaseEvent: events.BaseEvent{...},
    SubscriptionCanceled: &events.SubscriptionCanceledPayload{...},
})
```

**Files to create:**
- `/server/shared/events/subscription.go` - Event types and payloads
- `/server/subscriptions/events.go` - Publishing helpers

**Files to modify:**
- `/server/shared/events/types.go` - Add event type constants
- `/server/shared/topics/topics.go` - Add topic definition
- `/server/subscriptions/server.go` - Integrate publishing into handlers

**Acceptance Criteria:**
- 5 event types published on subscription lifecycle changes
- Events include all relevant payload data
- Events consumed by Notifications service for user notifications

---

### Phase 3: Event Consuming (Usage Tracking)

#### 3.1 Add Scheduling Event Subscription

Add subscription handler in `server/subscriptions/consumers.go`:

```go
package subscriptions

import (
    "context"
    "time"
    
    "encore.app/server/shared/events"
    "encore.app/server/shared/topics"
    "encore.dev/pubsub"
    "encore.dev/rlog"
)

//encore:service
type SubscriptionService struct {
    pubsub.Subscriber
}

func initService() (SubscriptionService, error) {
    sub := SubscriptionService{}
    
    // Subscribe to scheduling events for usage tracking
    _, err := pubsub.Subcribe(topics.SchedulingEventTopic, "usage-tracker", pubsub.SubscriberFunc(
        func(ctx context.Context, event *events.SchedulingEvent) error {
            return handleSchedulingEvent(ctx, event)
        },
    ))
    if err != nil {
        return sub, err
    }
    
    return sub, nil
}

func handleSchedulingEvent(ctx context.Context, event *events.SchedulingEvent) error {
    switch event.EventType {
    case events.EventAppointmentBooked:
        return handleAppointmentBooked(ctx, event.AppointmentBooked)
    case events.EventAppointmentCompleted:
        return handleAppointmentCompleted(ctx, event.AppointmentCompleted)
    case events.EventAppointmentCancelled:
        return handleAppointmentCancelled(ctx, event.AppointmentCancelled)
    }
    return nil
}

func handleAppointmentBooked(ctx context.Context, payload *events.AppointmentBookedPayload) error {
    // Check if booking should count against limit
    // (exclude certain statuses or sources if needed)
    return incrementUsage(ctx, payload.OrganizationID, "bookings_per_month")
}

func handleAppointmentCompleted(ctx context.Context, payload *events.AppointmentCompletedPayload) error {
    // Optionally track completed appointments separately
    return incrementUsage(ctx, payload.OrganizationID, "completed_bookings_per_month")
}

func handleAppointmentCancelled(ctx context.Context, payload *events.AppointmentCancelledPayload) error {
    // If cancelled after being booked, decrement usage
    // Only if refund eligible - need to check refund logic
    return decrementUsage(ctx, payload.OrganizationID, "bookings_per_month")
}
```

#### 3.2 Usage Tracking Helpers

Add to `server/subscriptions/usage.go`:

```go
package subscriptions

import (
    "context"
    "database/sql"
    "time"
    
    "encore.dev/rlog"
    "encore.dev/storage/sqldb"
)

func incrementUsage(ctx context.Context, orgID, metricKey string) error {
    return updateUsageMetric(ctx, orgID, metricKey, 1)
}

func decrementUsage(ctx context.Context, orgID, metricKey string) error {
    return updateUsageMetric(ctx, orgID, metricKey, -1)
}

func updateUsageMetric(ctx context.Context, orgID, metricKey string, delta int) error {
    tx, err := databaseManager.Begin(ctx)
    if err != nil {
        return err
    }
    defer tx.Rollback()
    
    periodStart := time.Now().Truncate(time.Month)
    periodEnd := periodStart.AddDate(0, 1, -1)
    
    _, err = tx.Exec(ctx, `
        INSERT INTO usage_metrics (organization_id, metric_key, period_start, period_end, value)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT(organization_id, metric_key, period_start)
        DO UPDATE SET value = usage_metrics.value + $5, updated_at = NOW()
    `, orgID, metricKey, periodStart, periodEnd, delta)
    if err != nil {
        rlog.Error("failed to update usage metric", "error", err, "org_id", orgID, "metric_key", metricKey)
        return err
    }
    
    return tx.Commit()
}

func GetCurrentUsage(ctx context.Context, orgID, metricKey string) (current int, limit int, err error) {
    periodStart := time.Now().Truncate(time.Month)
    
    var row struct {
        Value      sql.NullInt64
        LimitValue sql.NullInt64
    }
    
    err = databaseManager.QueryRow(ctx, `
        SELECT 
            COALESCE(um.value, 0),
            pf.int_value
        FROM plan_features pf
        JOIN subscriptions s ON s.plan_id = pf.plan_id
        LEFT JOIN usage_metrics um ON um.organization_id = s.organization_id 
            AND um.metric_key = pf.feature_key 
            AND um.period_start = $2
        WHERE s.organization_id = $1 
            AND s.status IN ('active', 'trialing')
            AND s.deleted_at IS NULL
            AND pf.feature_key = $3
            AND pf.value_type = 'int'
    `, orgID, periodStart, metricKey).Scan(&row.Value, &row.LimitValue)
    
    if err != nil {
        return 0, 0, err
    }
    
    current = int(row.Value.Int64)
    if row.LimitValue.Valid {
        limit = int(row.LimitValue.Int64)
    }
    
    return current, limit, nil
}
```

#### 3.3 Usage Event Publishing

When usage limit is approached or exceeded, publish usage events:

```go
func checkAndPublishUsageEvent(ctx context.Context, orgID, metricKey string, current, limit int) error {
    if limit <= 0 {
        return nil // unlimited
    }
    
    percentage := float64(current) / float64(limit) * 100
    
    if current >= limit {
        // Publish limit exceeded event
        _, err := topics.UsageEventTopic.Publish(ctx, &events.UsageEvent{
            BaseEvent: events.BaseEvent{
                EventID:   uuid.NewString(),
                EventType: events.EventPlanLimitExceeded,
                Timestamp: time.Now(),
            },
            PlanLimitExceeded: &events.PlanLimitExceededPayload{
                OrganizationID: orgID,
                MetricKey:       metricKey,
                CurrentUsage:    current,
                LimitValue:       limit,
            },
        })
        return err
    }
    
    if percentage >= 80 {
        // Publish approaching limit event
        _, err := topics.UsageEventTopic.Publish(ctx, &events.UsageEvent{
            BaseEvent: events.BaseEvent{...},
            PlanLimitApproaching: &events.PlanLimitApproachingPayload{
                OrganizationID: orgID,
                MetricKey:       metricKey,
                CurrentUsage:    current,
                LimitValue:       limit,
                Percentage:      percentage,
            },
        })
        return err
    }
    
    return nil
}
```

**Files to create:**
- `/server/subscriptions/consumers.go` - Event subscription handlers
- `/server/subscriptions/usage.go` - Usage tracking logic

**Acceptance Criteria:**
- Service consumes AppointmentBooked, AppointmentCompleted, AppointmentCancelled events
- Usage metrics updated in real-time
- Usage limit events published when 80% threshold reached and exceeded

---

### Phase 4: Billing Enhancements (Pause/Resume)

#### 4.1 Database Schema Enhancements

Create migration `2_subscriptions_enhancements.up.sql`:

```sql
-- ============================================================================
-- PHASE 4: SUBSCRIPTIONS ENHANCEMENTS
-- ============================================================================

-- Add pause/resume fields to subscriptions
ALTER TABLE subscriptions 
ADD COLUMN IF NOT EXISTS paused_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS pause_resume_changes JSONB DEFAULT '[]'::JSONB,
ADD COLUMN IF NOT EXISTS billing_paused_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS billing_resumed_at TIMESTAMPTZ;

-- Index for paused subscriptions
CREATE INDEX idx_subscriptions_paused ON subscriptions(paused_at)
    WHERE paused_at IS NOT NULL AND deleted_at IS NULL;

-- ============================================================================
-- SUBSCRIPTION CHANGE HISTORY
-- ============================================================================
CREATE TABLE subscription_changes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id     UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    change_type         TEXT NOT NULL, -- "created", "plan_upgrade", "plan_downgrade", "seats_changed", "paused", "resumed", "canceled"
    previous_value      JSONB,
    new_value           JSONB,
    reason              TEXT,
    triggered_by        TEXT, -- "user", "stripe_webhook", "system"
    actor_user_id       UUID,
    stripe_event_id     TEXT,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sub_changes_sub ON subscription_changes(subscription_id, created_at DESC);
CREATE INDEX idx_sub_changes_type ON subscription_changes(change_type);

-- ============================================================================
-- SUBSCRIPTION WEBHOOKS
-- ============================================================================
CREATE TABLE subscription_webhooks (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    webhook_url         TEXT NOT NULL,
    webhook_secret      TEXT NOT NULL,
    events              TEXT[] NOT NULL, -- Array of event types to subscribe
    is_active           BOOLEAN DEFAULT TRUE,
    failure_count       INT DEFAULT 0,
    last_failure_at     TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_sub_webhooks_org ON subscription_webhooks(organization_id, is_active);

-- ============================================================================
-- AUDIT LOGS (for compliance)
-- ============================================================================
CREATE TABLE audit_logs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    user_id             UUID,
    action              TEXT NOT NULL,
    resource_type       TEXT NOT NULL,
    resource_id         TEXT,
    changes             JSONB,
    ip_address          INET,
    user_agent          TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audit_org ON audit_logs(organization_id, created_at DESC);
CREATE INDEX idx_audit_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_action ON audit_logs(action, created_at DESC);
```

#### 4.2 Pause Subscription Endpoint

Add to `server/subscriptions/server.go`:

```go
//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/pause
func PauseSubscription(ctx context.Context, organizationId string, req *dto.PauseSubscriptionRequest) (*dto.PauseSubscriptionResponse, error) {
    
    if err := shared.ValidateStruct(req); err != nil {
        return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
    }
    
    userID, _ := auth.UserID()
    if userID == "" {
        return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
    }
    
    tx, err := databaseManager.Begin(ctx)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
    }
    defer tx.Rollback()
    
    // Verify admin/owner role
    var role string
    err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, 
        userID, organizationId).Scan(&role)
    if err != nil || (role != "admin" && role != "owner") {
        return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can pause subscriptions"}
    }
    
    // Get current subscription
    var sub struct {
        ID        string
        Status    string
        StripeSub string
    }
    err = tx.QueryRow(ctx, `
        SELECT id, status, stripe_subscription_id FROM subscriptions 
        WHERE organization_id = $1 AND deleted_at IS NULL AND status IN ('active', 'trialing')`, 
        organizationId).Scan(&sub.ID, &sub.Status, &sub.StripeSub)
    if err != nil {
        return nil, &errs.Error{Code: errs.NotFound, Message: "no active subscription found"}
    }
    
    // Pause in Stripe
    params := &stripe.SubscriptionPauseParams{
        Subscription: stripe.String(sub.StripeSub),
    }
    if req.ResumeDate != nil {
        params.ResumeAt = stripe.Int64(req.ResumeDate.Unix())
    }
    
    _, err = stripeClient.V1Subscriptions.Pause(ctx, sub.StripeSub, params)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to pause subscription in Stripe"}
    }
    
    now := time.Now()
    _, err = tx.Exec(ctx, `
        UPDATE subscriptions SET status = 'paused', paused_at = $1, updated_at = $2 
        WHERE id = $3`, now, now, sub.ID)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to pause subscription"}
    }
    
    // Record change history
    changeID := uuid.New().String()
    _, err = tx.Exec(ctx, `
        INSERT INTO subscription_changes (id, subscription_id, change_type, new_value, reason, triggered_by, actor_user_id, created_at)
        VALUES ($1, $2, 'paused', $3, $4, 'user', $5, $6)`,
        changeID, sub.ID, `{"status": "paused", "paused_at": now}`, req.Reason, userID, now)
    if err != nil {
        rlog.Error("failed to record pause change", "error", err)
    }
    
    if err = tx.Commit(); err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
    }
    
    // Publish subscription paused event
    publishSubscriptionEvent(ctx, &events.SubscriptionEvent{
        BaseEvent: events.BaseEvent{
            EventID:   uuid.NewString(),
            EventType: events.EventSubscriptionPaused,
            Timestamp: now,
        },
        SubscriptionPaused: &events.SubscriptionPausedPayload{
            SubscriptionID: sub.ID,
            OrganizationID: organizationId,
            PausedAt:        now,
            ResumeDate:      req.ResumeDate,
        },
    })
    
    return &dto.PauseSubscriptionResponse{
        Code:    200,
        Message: "subscription paused successfully",
    }, nil
}
```

#### 4.3 Resume Subscription Endpoint

```go
//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/resume
func ResumeSubscription(ctx context.Context, organizationId string) (*dto.ResumeSubscriptionResponse, error) {
    
    userID, _ := auth.UserID()
    if userID == "" {
        return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
    }
    
    tx, err := databaseManager.Begin(ctx)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
    }
    defer tx.Rollback()
    
    var role string
    err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, 
        userID, organizationId).Scan(&role)
    if err != nil || (role != "admin" && role != "owner") {
        return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can resume subscriptions"}
    }
    
    var sub struct {
        ID        string
        Status    string
        StripeSub string
    }
    err = tx.QueryRow(ctx, `
        SELECT id, status, stripe_subscription_id FROM subscriptions 
        WHERE organization_id = $1 AND deleted_at IS NULL AND status = 'paused'`, 
        organizationId).Scan(&sub.ID, &sub.Status, &sub.StripeSub)
    if err != nil {
        return nil, &errs.Error{Code: errs.NotFound, Message: "no paused subscription found"}
    }
    
    // Resume in Stripe
    params := &stripe.SubscriptionResumeParams{
        Subscription: stripe.String(sub.StripeSub),
        ResumeAt:    stripe.String("now"),
    }
    
    _, err = stripeClient.V1Subscriptions.Resume(ctx, sub.StripeSub, params)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to resume subscription in Stripe"}
    }
    
    now := time.Now()
    _, err = tx.Exec(ctx, `
        UPDATE subscriptions SET status = 'active', paused_at = NULL, updated_at = $1 
        WHERE id = $2`, now, sub.ID)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to resume subscription"}
    }
    
    // Record change history
    changeID := uuid.New().String()
    _, err = tx.Exec(ctx, `
        INSERT INTO subscription_changes (id, subscription_id, change_type, new_value, triggered_by, actor_user_id, created_at)
        VALUES ($1, $2, 'resumed', $3, 'user', $4, $5)`,
        changeID, sub.ID, `{"status": "active"}`, userID, now)
    if err != nil {
        rlog.Error("failed to record resume change", "error", err)
    }
    
    if err = tx.Commit(); err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
    }
    
    // Publish event
    publishSubscriptionEvent(ctx, &events.SubscriptionEvent{
        BaseEvent: events.BaseEvent{
            EventID:   uuid.NewString(),
            EventType: events.EventSubscriptionResumed,
            Timestamp: now,
        },
        SubscriptionResumed: &events.SubscriptionResumedPayload{
            SubscriptionID: sub.ID,
            OrganizationID: organizationId,
            ResumedAt:      now,
        },
    })
    
    return &dto.ResumeSubscriptionResponse{
        Code:    200,
        Message: "subscription resumed successfully",
    }, nil
}
```

#### 4.4 Usage Check Endpoint

```go
//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/usage
func GetSubscriptionUsage(ctx context.Context, organizationId string) (*dto.GetSubscriptionUsageResponse, error) {
    
    userID, _ := auth.UserID()
    if userID == "" {
        return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
    }
    
    tx, err := databaseManager.Begin(ctx)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
    }
    defer tx.Rollback()
    
    var role string
    err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, 
        userID, organizationId).Scan(&role)
    if err != nil || (role != "admin" && role != "owner") {
        return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can view usage"}
    }
    
    // Get plan features
    rows, err := tx.Query(ctx, `
        SELECT pf.feature_key, pf.int_value, pf.bool_value, pf.is_hard_limit
        FROM plan_features pf
        JOIN subscriptions s ON s.plan_id = pf.plan_id
        WHERE s.organization_id = $1 AND s.status IN ('active', 'trialing') AND s.deleted_at IS NULL
          AND pf.value_type IN ('int', 'boolean')
    `, organizationId)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch plan features"}
    }
    defer rows.Close()
    
    periodStart := time.Now().Truncate(time.Month)
    var usages []dto.UsageMetric
    
    for rows.Next() {
        var featureKey string
        var limit sql.NullInt64
        var isHardLimit bool
        
        err = rows.Scan(&featureKey, &limit, &isHardLimit)
        if err != nil {
            continue
        }
        
        var current int
        err = tx.QueryRow(ctx, `
            SELECT COALESCE(value, 0) FROM usage_metrics 
            WHERE organization_id = $1 AND metric_key = $2 AND period_start = $3`,
            organizationId, featureKey, periodStart).Scan(&current)
        if err != nil && err != sqldb.ErrNoRows {
            continue
        }
        
        usages = append(usages, dto.UsageMetric{
            MetricKey:    featureKey,
            CurrentValue: current,
            LimitValue:   int(limit.Int64),
            IsUnlimited:  !limit.Valid,
            IsHardLimit:  isHardLimit,
            IsApproaching: limit.Valid && float64(current) >= float64(limit.Int64)*0.8,
            IsExceeded:   limit.Valid && current >= int(limit.Int64),
        })
    }
    
    if err = tx.Commit(); err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
    }
    
    return &dto.GetSubscriptionUsageResponse{
        Code:    200,
        Message: "usage retrieved successfully",
        Usage:   usages,
    }, nil
}
```

#### 4.5 Feature Availability Check Endpoint

```go
//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/features/:featureKey
func CheckFeatureAvailability(ctx context.Context, organizationId, featureKey string) (*dto.CheckFeatureAvailabilityResponse, error) {
    
    userID, _ := auth.UserID()
    if userID == "" {
        return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
    }
    
    tx, err := databaseManager.Begin(ctx)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
    }
    defer tx.Rollback()
    
    var response struct {
        IsAvailable bool
        LimitValue  sql.NullInt64
        CurrentUsage int
        IsHardLimit  bool
    }
    
    err = tx.QueryRow(ctx, `
        SELECT 
            CASE 
                WHEN pf.value_type = 'boolean' THEN pf.bool_value
                WHEN pf.value_type = 'int' AND (um.value IS NULL OR um.value < pf.int_value OR pf.int_value IS NULL) THEN true
                ELSE false
            END,
            pf.int_value,
            COALESCE(um.value, 0),
            pf.is_hard_limit
        FROM plan_features pf
        JOIN subscriptions s ON s.plan_id = pf.plan_id
        LEFT JOIN usage_metrics um ON um.organization_id = s.organization_id 
            AND um.metric_key = pf.feature_key 
            AND um.period_start = DATE_TRUNC('month', NOW())
        WHERE s.organization_id = $1 
            AND s.status IN ('active', 'trialing') 
            AND s.deleted_at IS NULL
            AND pf.feature_key = $2
    `, organizationId, featureKey).Scan(&response.IsAvailable, &response.LimitValue, &response.CurrentUsage, &response.IsHardLimit)
    
    if err == sqldb.ErrNoRows {
        return nil, &errs.Error{Code: errs.NotFound, Message: "feature not found or no active subscription"}
    }
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to check feature availability"}
    }
    
    if err = tx.Commit(); err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
    }
    
    return &dto.CheckFeatureAvailabilityResponse{
        Code:         200,
        Message:      "feature availability checked",
        FeatureKey:   featureKey,
        IsAvailable:  response.IsAvailable,
        CurrentUsage: response.CurrentUsage,
        LimitValue:   int(response.LimitValue.Int64),
    }, nil
}
```

#### 4.6 Change History Endpoint

```go
//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/history
func GetSubscriptionHistory(ctx context.Context, organizationId string, req *dto.GetSubscriptionHistoryRequest) (*dto.GetSubscriptionHistoryResponse, error) {
    
    if err := shared.ValidateStruct(req); err != nil {
        return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
    }
    
    userID, _ := auth.UserID()
    if userID == "" {
        return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
    }
    
    tx, err := databaseManager.Begin(ctx)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
    }
    defer tx.Rollback()
    
    var role string
    err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, 
        userID, organizationId).Scan(&role)
    if err != nil || (role != "admin" && role != "owner") {
        return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can view history"}
    }
    
    var subscriptionID string
    err = tx.QueryRow(ctx, `
        SELECT id FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL
        ORDER BY created_at DESC LIMIT 1`, organizationId).Scan(&subscriptionID)
    if err != nil {
        return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
    }
    
    limit := req.Limit
    if limit <= 0 || limit > 100 {
        limit = 20
    }
    
    rows, err := tx.Query(ctx, `
        SELECT id, change_type, previous_value, new_value, reason, triggered_by, actor_user_id, created_at
        FROM subscription_changes 
        WHERE subscription_id = $1
        ORDER BY created_at DESC
        LIMIT $2`, subscriptionID, limit)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch history"}
    }
    defer rows.Close()
    
    var changes []dto.SubscriptionChange
    for rows.Next() {
        var change dto.SubscriptionChange
        err = rows.Scan(&change.ID, &change.ChangeType, &change.PreviousValue, &change.NewValue, 
            &change.Reason, &change.TriggeredBy, &change.ActorUserID, &change.CreatedAt)
        if err != nil {
            continue
        }
        changes = append(changes, change)
    }
    
    if err = tx.Commit(); err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
    }
    
    return &dto.GetSubscriptionHistoryResponse{
        Code:    200,
        Message: "history retrieved successfully",
        Changes: changes,
    }, nil
}
```

#### 4.7 Webhook Registration Endpoint

```go
//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/webhooks
func RegisterWebhook(ctx context.Context, organizationId string, req *dto.RegisterWebhookRequest) (*dto.RegisterWebhookResponse, error) {
    
    if err := shared.ValidateStruct(req); err != nil {
        return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
    }
    
    userID, _ := auth.UserID()
    if userID == "" {
        return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
    }
    
    tx, err := databaseManager.Begin(ctx)
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
    }
    defer tx.Rollback()
    
    var role string
    err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, 
        userID, organizationId).Scan(&role)
    if err != nil || role != "owner" {
        return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only owners can manage webhooks"}
    }
    
    webhookID := uuid.New().String()
    webhookSecret := uuid.New().String()
    
    _, err = tx.Exec(ctx, `
        INSERT INTO subscription_webhooks (id, organization_id, webhook_url, webhook_secret, events, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        webhookID, organizationId, req.WebhookURL, webhookSecret, req.Events, time.Now(), time.Now())
    if err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to register webhook"}
    }
    
    if err = tx.Commit(); err != nil {
        return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
    }
    
    return &dto.RegisterWebhookResponse{
        Code:           201,
        Message:        "webhook registered successfully",
        WebhookID:      webhookID,
        WebhookSecret:  webhookSecret, // Only returned once!
    }, nil
}
```

#### 4.8 New DTOs Required

Create new DTO files:

```go
// /server/shared/dto/subscription_pause.go
package dto

type PauseSubscriptionRequest struct {
    ResumeDate *time.Time `json:"resume_date,omitempty"`
    Reason     string     `json:"reason"`
}

type PauseSubscriptionResponse struct {
    Code    int    `json:"code"`
    Message string `json:"message"`
}

type ResumeSubscriptionResponse struct {
    Code    int    `json:"code"`
    Message string `json:"message"`
}
```

```go
// /server/shared/dto/subscription_usage.go
package dto

import "time"

type GetSubscriptionUsageResponse struct {
    Code    int          `json:"code"`
    Message string       `json:"message"`
    Usage   []UsageMetric `json:"usage"`
}

type UsageMetric struct {
    MetricKey      string  `json:"metric_key"`
    CurrentValue   int     `json:"current_value"`
    LimitValue     int     `json:"limit_value"`
    IsUnlimited    bool    `json:"is_unlimited"`
    IsHardLimit    bool    `json:"is_hard_limit"`
    IsApproaching  bool    `json:"is_approaching"`
    IsExceeded     bool    `json:"is_exceeded"`
}

type CheckFeatureAvailabilityResponse struct {
    Code         int    `json:"code"`
    Message      string `json:"message"`
    FeatureKey   string `json:"feature_key"`
    IsAvailable  bool   `json:"is_available"`
    CurrentUsage int    `json:"current_usage"`
    LimitValue   int    `json:"limit_value"`
}
```

```go
// /server/shared/dto/subscription_history.go
package dto

type GetSubscriptionHistoryRequest struct {
    Limit int `json:"limit"`
}

type GetSubscriptionHistoryResponse struct {
    Code    int                   `json:"code"`
    Message string                `json:"message"`
    Changes []SubscriptionChange  `json:"changes"`
}

type SubscriptionChange struct {
    ID            string          `json:"id"`
    ChangeType    string          `json:"change_type"`
    PreviousValue json.RawMessage `json:"previous_value,omitempty"`
    NewValue      json.RawMessage `json:"new_value,omitempty"`
    Reason        string          `json:"reason,omitempty"`
    TriggeredBy   string          `json:"triggered_by"`
    ActorUserID  *string         `json:"actor_user_id,omitempty"`
    CreatedAt     time.Time       `json:"created_at"`
}
```

```go
// /server/shared/dto/subscription_webhook.go
package dto

type RegisterWebhookRequest struct {
    WebhookURL string   `json:"webhook_url" validate:"required,url"`
    Events     []string `json:"events" validate:"required,min=1"`
}

type RegisterWebhookResponse struct {
    Code          int    `json:"code"`
    Message       string `json:"message"`
    WebhookID     string `json:"webhook_id"`
    WebhookSecret string `json:"webhook_secret"` // Only returned on creation!
}
```

**Files to create:**
- `/server/subscriptions/migrations/2_subscriptions_enhancements.up.sql`
- `/server/shared/dto/subscription_pause.go`
- `/server/shared/dto/subscription_usage.go`
- `/server/shared/dto/subscription_history.go`
- `/server/shared/dto/subscription_webhook.go`

**Files to modify:**
- `/server/subscriptions/server.go` - Add 5 new endpoints
- `/server/shared/entities/subscription.go` - Add new fields (paused_at, etc.)

**Acceptance Criteria:**
- Pause/Resume works with Stripe integration
- Usage check returns all plan limits with current usage
- Feature availability check works for any feature key
- Change history shows all subscription modifications
- Webhook registration with secret generation works

---

### Phase 5: Observability

#### 5.1 Health Check Endpoints

Add to `server/subscriptions/server.go`:

```go
//encore:api public method=GET path=/health
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
    
    // Check database connectivity
    err := databaseManager.QueryRow(ctx, "SELECT 1").Err()
    if err != nil {
        return &dto.HealthCheckResponse{
            Code:    503,
            Message: "database unavailable",
            Checks: dto.HealthChecks{
                Database: "unhealthy",
            },
        }, nil
    }
    
    return &dto.HealthCheckResponse{
        Code:    200,
        Message: "healthy",
        Checks: dto.HealthChecks{
            Database: "healthy",
        },
    }, nil
}

//encore:api public method=GET path=/health/ready
func ReadinessCheck(ctx context.Context) (*dto.ReadinessCheckResponse, error) {
    
    var checks struct {
        DB    bool
        Cache bool
    }
    
    // Database check
    if err := databaseManager.QueryRow(ctx, "SELECT 1").Err(); err == nil {
        checks.DB = true
    }
    
    // Cache check
    _, err := Plans.Get(ctx, "health_check")
    checks.Cache = (err == nil) // Cache is optional
    
    if !checks.DB {
        return nil, &errs.Error{Code: errs.Unavailable, Message: "service not ready"}
    }
    
    return &dto.ReadinessCheckResponse{
        Code:   200,
        Ready:  true,
        Checks: checks,
    }, nil
}
```

#### 5.2 Structured Logging Enhancement

All endpoints should log with structured logging:

```go
func GetSubscription(ctx context.Context) (*dto.GetSubscriptionResponse, error) {
    
    userID, _ := auth.UserID()
    
    rlog.Info("fetching subscription",
        "user_id", userID,
        "organization_id", activeOrgID,
    )
    
    // ... endpoint logic
    
    rlog.Info("subscription fetched",
        "subscription_id", subscription.Id,
        "status", subscription.Status,
    )
}
```

#### 5.3 Metrics

Add to `server/subscriptions/metrics.go`:

```go
package subscriptions

import (
    "encore.dev/metrics"
)

var (
    subscriptionActive = metrics.NewGauge[uint64](
        "subscription:status:active",
        metrics.Description{
            MetricName: "subscription_active",
            MetricHelp: "Number of active subscriptions",
        },
    )
    
    subscriptionCreated = metrics.NewCounter(
        "subscription:created:total",
        metrics.Description{
            MetricName: "subscription_created_total",
            MetricHelp: "Total number of subscriptions created",
        },
    )
    
    subscriptionCanceled = metrics.NewCounter(
        "subscription:canceled:total",
        metrics.Description{
            MetricName: "subscription_canceled_total", 
            MetricHelp: "Total number of subscriptions canceled",
        },
    )
    
    usageLimitExceeded = metrics.NewCounter(
        "usage:limit:exceeded:total",
        metrics.Description{
            MetricName: "usage_limit_exceeded_total",
            MetricHelp: "Total number of times usage limits were exceeded",
        },
    )
    
    apiLatency = metrics.NewHistogram(
        "subscription:api:latency",
        metrics.HistogramConfig{
            MetricName: "subscription_api_latency",
            MetricHelp: "API latency in milliseconds",
            Buckets:    []float64{10, 25, 50, 100, 250, 500, 1000},
        },
    )
)
```

**Files to create:**
- `/server/subscriptions/metrics.go`

**Acceptance Criteria:**
- Health and readiness endpoints return proper status
- Structured logging on all endpoints
- Metrics exported for Prometheus scraping

---

## Implementation Order Summary

| Phase | Priority | Deliverables |
|-------|----------|--------------|
| 1 | Critical | Error handling consistency, Unit tests |
| 2 | High     | Event publishing (5 event types) |
| 3 | High     | Event consuming for usage tracking |
| 4 | Medium   | Pause/Resume, Usage Check, History, Webhooks |
| 5 | Medium   | Health checks, Observability |

---

## Consequences

**Positive:**
- Complete subscription lifecycle management (pause/resume/usage limits)
- Real-time usage tracking with event-driven architecture
- Comprehensive audit trail for compliance
- Production-grade observability

**Negative / Trade-offs:**
- Additional database tables increase complexity
- Event-driven usage tracking adds latency vs. direct DB triggers
- Webhook registration requires secure secret management

**Risks:**
- Race conditions in usage tracking - mitigated by DB-level locking
- Event delivery failures - Encore pubsub handles retries
- Webhook endpoint security - require auth and signature validation

## Alternatives Considered

1. **DB Triggers for Usage** - Rejected because:
   - Tight coupling to specific database
   - Harder to scale across services
   - Less visibility into usage events

2. **Sync Webhook Delivery** - Rejected because:
   - Blocks API responses
   - No retry capability
   - Poor scalability

3. **Separate Topic per Event Type** - Rejected because:
   - More operational overhead
   - Event correlation harder
   - Current fat-event pattern works well

## File Structure Summary

### New Files to Create:
```
/server/
├── subscriptions/
│   ├── migrations/
│   │   └── 2_subscriptions_enhancements.up.sql
│   ├── events.go
│   ├── consumers.go
│   ├── usage.go
│   ├── metrics.go
│   └── subscriptions_test.go
└── shared/
    ├── events/
    │   └── subscription.go
    └── dto/
        ├── subscription_pause.go
        ├── subscription_usage.go
        ├── subscription_history.go
        └── subscription_webhook.go
```

### Existing Files to Modify:
```
/server/
├── subscriptions/
│   └── server.go (add 7 new endpoints)
└── shared/
    ├── events/
    │   └── types.go (add constants)
    └── topics/
        └── topics.go (add topic)
```

---

## Acceptance Criteria (Cross-Phase)

1. **Error Handling**: All endpoints return consistent Encore error format
2. **Tests**: 80%+ coverage on core business logic
3. **Events**: 5 subscription lifecycle events published
4. **Consuming**: Scheduling events processed for usage tracking
5. **Pause/Resume**: End-to-end with Stripe integration
6. **Usage**: Real-time usage against plan limits
7. **History**: Complete audit trail of changes
8. **Webhooks**: Registration with secret generation
9. **Health**: Proper health/readiness endpoints
10. **Metrics**: Prometheus metrics exported
