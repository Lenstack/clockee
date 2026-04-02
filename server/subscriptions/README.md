# Subscriptions Microservice

The subscriptions service manages subscription plans, billing, and usage tracking for the Clockee platform. It integrates with Stripe for payment processing and publishes events for cross-service communication.

## Overview

- **Service Name**: subscriptions
- **Database**: PostgreSQL (multi-tenant)
- **Cache**: Redis cluster for plan caching
- **Payment Provider**: Stripe
- **Framework**: Encore.go

## API Endpoints

### Plans Management

#### GET /plans

List all active subscription plans. Results are cached for 30 days.

**Auth**: Required (any authenticated user who is a member of an organization)

**Response**:
```json
{
  "code": 200,
  "message": "plans retrieved successfully",
  "plans": [
    {
      "id": "uuid",
      "product_id": "prod_xxx",
      "price_id": "price_xxx",
      "name": "Pro",
      "description": "Professional plan",
      "price": 29.00,
      "currency": "USD",
      "interval": "month",
      "interval_count": 1,
      "free_trial_days": 14,
      "is_active": true,
      "is_popular": true,
      "sort_order": 1,
      "features": [
        {
          "feature_key": "bookings_per_month",
          "value_type": "int",
          "int_value": 100,
          "bool_value": null,
          "is_hard_limit": true
        }
      ]
    }
  ]
}
```

#### POST /plans

Create a new subscription plan. Admin-only endpoint.

**Auth**: Required (super_admin role only)

**Request**:
```json
{
  "product_id": "prod_xxx",
  "price_id": "price_xxx",
  "name": "Pro",
  "description": "Professional plan",
  "price": 29.00,
  "currency": "USD",
  "interval": "month",
  "interval_count": 1,
  "free_trial_days": 14,
  "is_active": true,
  "is_popular": true,
  "sort_order": 1,
  "features": []
}
```

---

### Subscription Management

#### GET /subscription

Get the current organization's subscription. Requires admin or owner role.

**Auth**: Required (admin/owner role)

**Response**:
```json
{
  "code": 200,
  "message": "subscription retrieved successfully",
  "subscription": {
    "id": "uuid",
    "organization_id": "uuid",
    "plan_id": "uuid",
    "stripe_subscription_id": "sub_xxx",
    "stripe_customer_id": "cus_xxx",
    "status": "active",
    "period_start": "2024-01-01T00:00:00Z",
    "period_end": "2024-02-01T00:00:00Z",
    "cancel_at_period_end": false,
    "canceled_at": null,
    "trial_start": null,
    "trial_end": null,
    "seats": 5,
    "is_paused": false,
    "metadata": {}
  }
}
```

#### POST /organizations/:organizationId/subscriptions

Update an existing subscription (change plan or seats).

**Auth**: Required (admin/owner role)

**Request**:
```json
{
  "plan_id": "uuid (optional)",
  "seats": 10
}
```

**Notes**:
- Upgrades are charged immediately (proration invoiced)
- Downgrades create prorations credited to next invoice
- Cannot update canceled subscriptions

#### POST /organizations/:organizationId/subscriptions/cancel

Cancel a subscription. The subscription remains active until the end of the billing period.

**Auth**: Required (admin/owner role)

**Response**:
```json
{
  "code": 200,
  "message": "subscription canceled successfully"
}
```

---

### Checkout & Portal

#### POST /organizations/:organizationId/subscriptions/checkout

Create a Stripe Checkout session for new subscriptions or upgrades.

**Auth**: Required (admin/owner role)

**Request**:
```json
{
  "plan_id": "uuid",
  "seats": 5,
  "success_url": "https://app.clockee.io/success",
  "cancel_url": "https://app.clockee.io/cancel"
}
```

**Response**:
```json
{
  "code": 200,
  "message": "checkout session created successfully",
  "redirect_url": "https://checkout.stripe.com/..."
}
```

**Validation**:
- Seats must be at least the number of current organization members
- Seats cannot exceed plan's `staff_members` limit

#### POST /organizations/:organizationId/subscriptions/portal

Create a Stripe Billing Portal session for managing billing.

**Auth**: Required (admin/owner role)

**Request**:
```json
{
  "return_url": "https://app.clockee.io/settings"
}
```

**Response**:
```json
{
  "code": 200,
  "message": "customer portal session created successfully",
  "redirect_url": "https://billing.stripe.com/..."
}
```

---

### Pause & Resume

#### POST /organizations/:organizationId/subscriptions/pause

Pause an active subscription.

**Auth**: Required (admin/owner role)

**Request**:
```json
{
  "reason": "Taking a break"
}
```

**Notes**:
- Cannot pause canceled subscriptions
- Cannot pause already paused subscriptions

#### POST /organizations/:organizationId/subscriptions/resume

Resume a paused subscription.

**Auth**: Required (admin/owner role)

**Request**:
```json
{
  "reason": "Returning from break"
}
```

**Notes**:
- Cannot resume canceled subscriptions
- Cannot resume active subscriptions

---

### Usage & Features

#### GET /organizations/:organizationId/subscriptions/usage

Get current usage metrics for the billing period.

**Auth**: Required (admin/owner role)

**Response**:
```json
{
  "code": 200,
  "message": "usage retrieved successfully",
  "usage": [
    {
      "metric_key": "bookings_per_month",
      "value": 45,
      "limit_value": 100,
      "is_unlimited": false,
      "period_start": "2024-01-01T00:00:00Z",
      "period_end": "2024-01-31T23:59:59Z"
    }
  ],
  "seats": 5,
  "plan_name": "Pro",
  "period_start": "2024-01-01T00:00:00Z",
  "period_end": "2024-01-31T23:59:59Z"
}
```

#### GET /organizations/:organizationId/subscriptions/features/:featureKey

Check if a feature is available and get its limit.

**Auth**: Required (admin/owner role)

**Response**:
```json
{
  "code": 200,
  "message": "feature limit retrieved successfully",
  "feature": {
    "feature_key": "bookings_per_month",
    "limit_value": 100,
    "current_usage": 45,
    "is_unlimited": false,
    "is_hard_limit": true,
    "value_type": "int"
  }
}
```

---

### History & Invoices

#### GET /organizations/:organizationId/subscriptions/history

Get subscription change history with pagination.

**Auth**: Required (admin/owner role)

**Query Parameters**:
- `page` (default: 1)
- `limit` (default: 20, max: 100)

**Response**:
```json
{
  "code": 200,
  "message": "history retrieved successfully",
  "changes": [
    {
      "id": "uuid",
      "change_type": "updated",
      "field_changed": "seats",
      "old_value": "5",
      "new_value": "10",
      "reason": null,
      "changed_by": "user-uuid",
      "created_at": "2024-01-15T00:00:00Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 25,
  "has_more": true
}
```

#### GET /organizations/:organizationId/invoices

List organization invoices with pagination.

**Auth**: Required (admin/owner role)

**Query Parameters**:
- `page` (default: 1)
- `limit` (default: 20, max: 100)

**Response**:
```json
{
  "code": 200,
  "message": "invoices retrieved successfully",
  "invoices": [
    {
      "id": "uuid",
      "organization_id": "uuid",
      "subscription_id": "uuid",
      "stripe_invoice_id": "in_xxx",
      "amount_due": 2900,
      "amount_paid": 2900,
      "amount_remaining": 0,
      "currency": "USD",
      "status": "paid",
      "invoice_pdf": "https://...",
      "hosted_invoice_url": "https://...",
      "due_date": "2024-02-01T00:00:00Z",
      "paid_at": "2024-01-15T00:00:00Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 10,
  "has_more": false
}
```

---

### Refunds

#### POST /organizations/:organizationId/subscriptions/refund

Issue a refund for a payment. Owner only.

**Auth**: Required (owner role)

**Request**:
```json
{
  "payment_intent_id": "pi_xxx",
  "amount": 2900,
  "reason": "duplicate_charge",
  "description": "Customer request"
}
```

**Response**:
```json
{
  "code": 200,
  "message": "refund created successfully"
}
```

---

### Webhooks

#### POST /stripe/webhook

Stripe webhook endpoint (public). Handles events:
- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`
- `invoice.created`
- `customer.subscription.trial_will_end`
- `customer.deleted`
- `charge.refunded`

**Notes**:
- Validates Stripe webhook signature
- Implements idempotency via `stripe_events` table
- Processes events asynchronously

---

### Health Checks

#### GET /health

Basic health check.

**Auth**: Public

**Response**:
```json
{
  "status": "ok"
}
```

#### GET /health/ready

Readiness check (includes database connectivity).

**Auth**: Public

**Response**:
```json
{
  "status": "ready"
}
```

---

## Database Schema

### Plans Tables

#### plans

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| product_id | TEXT | Stripe Product ID |
| price_id | TEXT | Stripe Price ID (unique) |
| name | TEXT | Plan name |
| description | TEXT | Plan description |
| price | NUMERIC(10,2) | Price amount |
| currency | TEXT | Currency code (default: USD) |
| interval | TEXT | Billing interval (month/year/week/day) |
| interval_count | INT | Interval multiplier |
| features | JSONB | Plan features array |
| free_trial_days | INT | Free trial days (default: 0) |
| is_active | BOOLEAN | Plan is active |
| is_popular | BOOLEAN | Show as popular |
| sort_order | INT | Display sort order |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update |
| deleted_at | TIMESTAMPTZ | Soft delete |

**Indexes**:
- `idx_plans_product` on product_id
- `idx_plans_price` on price_id
- `idx_plans_active` on (is_active, sort_order)

#### plan_features

| Column | Type | Description |
|--------|------|-------------|
| plan_id | UUID | FK to plans |
| feature_key | TEXT | Feature identifier |
| value_type | TEXT | int or boolean |
| int_value | INT | Numeric limit |
| bool_value | BOOLEAN | Boolean feature flag |
| is_hard_limit | BOOLEAN | Whether limit is enforced |

**Valid feature keys**:
- `bookings_per_month` - Monthly booking limit
- `staff_members` - Team member limit
- `services` - Service count limit
- `locations` - Location count limit
- `ai_conversations_per_month` - AI chat limit
- `sms_notifications_per_month` - SMS limit
- `email_notifications_per_month` - Email limit
- `calendar_integrations` - Calendar count
- `social_channels` - Social media channels
- `custom_forms` - Custom form limit
- `api_calls_per_day` - API limit
- `storage_mb` - Storage limit
- `video_call_minutes_per_month` - Video minutes
- `packages_enabled` - Package features
- `client_portal_enabled` - Client portal
- `memberships_enabled` - Memberships
- `marketplace_listing` - Marketplace
- `remove_branding` - Remove branding
- `white_label` - White labeling
- `sso` - SSO support
- `audit_log` - Audit logging

---

### Subscriptions Tables

#### subscriptions

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| organization_id | UUID | Organization FK |
| plan_id | UUID | FK to plans |
| stripe_subscription_id | TEXT | Stripe subscription ID |
| stripe_customer_id | TEXT | Stripe customer ID |
| status | subscription_status | Current status |
| billing_cycle | billing_cycle | Monthly or yearly |
| period_start | TIMESTAMPTZ | Billing period start |
| period_end | TIMESTAMPTZ | Billing period end |
| cancel_at_period_end | BOOLEAN | Scheduled cancellation |
| canceled_at | TIMESTAMPTZ | Cancellation timestamp |
| cancel_reason | TEXT | Cancellation reason |
| trial_start | TIMESTAMPTZ | Trial start |
| trial_end | TIMESTAMPTZ | Trial end |
| seats | INT | Number of seats |
| is_paused | BOOLEAN | Pause state |
| paused_at | TIMESTAMPTZ | Pause timestamp |
| pause_expires_at | TIMESTAMPTZ | Pause expiration |
| resumed_at | TIMESTAMPTZ | Resume timestamp |
| pause_reason | TEXT | Pause reason |
| metadata | JSONB | Additional metadata |

**Indexes**:
- `idx_one_active_subscription` unique on (organization_id) where status IN ('active', 'trialing')
- `idx_subscriptions_org` on organization_id
- `idx_subscriptions_stripe` on stripe_subscription_id
- `idx_subscriptions_status` on status
- `idx_subscriptions_paused` on (is_paused, paused_at)

**Status values**: active, trialing, past_due, canceled, unpaid, incomplete, incomplete_expired, paused

---

### Events & Auditing

#### subscription_events

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| subscription_id | UUID | FK to subscriptions |
| stripe_event_id | TEXT | Stripe event ID |
| event_type | TEXT | Event type |
| payload | JSONB | Event payload |
| processed | BOOLEAN | Processing status |
| processed_at | TIMESTAMPTZ | Processing timestamp |

#### subscription_changes

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| subscription_id | UUID | FK to subscriptions |
| organization_id | UUID | Organization FK |
| change_type | subscription_change_type | Type of change |
| field_changed | TEXT | Field that changed |
| old_value | TEXT | Previous value |
| new_value | TEXT | New value |
| reason | TEXT | Change reason |
| changed_by | UUID | User who made change |

**Change types**: created, updated, paused, resumed, canceled, upgraded, downgraded, renewed, seats_changed

#### subscription_audit_logs

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| subscription_id | UUID | FK to subscriptions |
| organization_id | UUID | Organization FK |
| action | TEXT | Action performed |
| actor_id | UUID | Actor user ID |
| actor_type | TEXT | user, system, or stripe |
| description | TEXT | Action description |
| old_state | JSONB | Previous state |
| new_state | JSONB | New state |
| ip_address | TEXT | Client IP |
| user_agent | TEXT | Client user agent |

---

### Usage & Webhooks

#### usage_metrics

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| organization_id | UUID | Organization FK |
| metric_key | TEXT | Metric identifier |
| period_start | DATE | Period start |
| period_end | DATE | Period end |
| value | INT | Current value |
| limit_value | INT | Limit value |
| subscription_id | UUID | FK to subscriptions |
| is_estimated | BOOLEAN | Is estimate |

**Indexes**:
- `idx_usage_metrics_org` on (organization_id, period_start, period_end)
- `idx_usage_metrics_key` on (metric_key, period_start)

#### subscription_webhooks

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| organization_id | UUID | Organization FK |
| name | TEXT | Webhook name |
| url | TEXT | Webhook URL |
| events | TEXT[] | Subscribed events |
| secret | TEXT | Signing secret |
| is_active | BOOLEAN | Active status |
| last_event_id | UUID | Last delivered event |
| last_delivered_at | TIMESTAMPTZ | Last delivery |

#### subscription_webhook_logs

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| webhook_id | UUID | FK to subscription_webhooks |
| event_id | UUID | Event ID |
| event_type | TEXT | Event type |
| payload | JSONB | Delivery payload |
| status_code | INT | HTTP response code |
| success | BOOLEAN | Delivery success |
| error_message | TEXT | Error message |
| response_time_ms | INT | Response time |
| retry_count | INT | Retry attempts |

---

### Payouts

#### payouts

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| organization_id | UUID | Organization FK |
| amount | NUMERIC(12,2) | Payout amount |
| currency | currency_code | Currency |
| status | payout_status | Payout status |
| provider_payout_id | TEXT | Provider ID |
| period_start | TIMESTAMPTZ | Period start |
| period_end | TIMESTAMPTZ | Period end |

**Status values**: pending, in_transit, paid, failed, cancelled

---

## Event System

### Published Events

The subscriptions service publishes events to `SubscriptionEventTopic`:

| Event | Description |
|-------|-------------|
| `subscription.subscription.created` | New subscription created |
| `subscription.subscription.updated` | Subscription updated |
| `subscription.subscription.paused` | Subscription paused |
| `subscription.subscription.resumed` | Subscription resumed |
| `subscription.subscription.cancelled` | Subscription canceled |

#### Payload Examples

**subscription.created**:
```json
{
  "subscription_id": "uuid",
  "organization_id": "uuid",
  "plan_id": "uuid",
  "plan_name": "Pro",
  "stripe_subscription_id": "sub_xxx",
  "status": "active",
  "seats": 5,
  "period_start": "2024-01-01T00:00:00Z",
  "period_end": "2024-02-01T00:00:00Z",
  "billing_cycle": "monthly",
  "created_at": "2024-01-01T00:00:00Z"
}
```

**subscription.updated**:
```json
{
  "subscription_id": "uuid",
  "organization_id": "uuid",
  "plan_id": "uuid",
  "plan_name": "Pro",
  "previous_plan_id": "uuid",
  "previous_plan_name": "Starter",
  "status": "active",
  "seats": 10,
  "previous_seats": 5,
  "period_start": "2024-01-01T00:00:00Z",
  "period_end": "2024-02-01T00:00:00Z",
  "updated_at": "2024-01-15T00:00:00Z",
  "change_reason": "upgrade"
}
```

---

### Consumed Events

The subscriptions service subscribes to `SchedulingEventTopic` to track usage:

| Event | Handler | Action |
|-------|---------|--------|
| `scheduling.appointment.booked` | track-subscription-usage | Increment bookings_per_month |
| `scheduling.appointment.cancelled` | track-subscription-usage | No action (business decision) |

**Usage tracking**:
- Metrics are tracked per billing period (month)
- Booking counts increment on appointment creation
- Cancellations do not decrement the count

---

## Integration Points

### Stripe Integration

**Setup Required**:
1. Configure Stripe API keys in environment variables
2. Set webhook URL to `/stripe/webhook`
3. Configure webhook signing secret

**Webhook Events Handled**:
- `checkout.session.completed` - Creates subscription
- `customer.subscription.created` - Updates status
- `customer.subscription.updated` - Syncs changes
- `customer.subscription.deleted` - Marks as canceled
- `invoice.paid` - Updates invoice status
- `invoice.payment_failed` - Updates invoice status
- `invoice.created` - Creates invoice record
- `customer.subscription.trial_will_end` - Triggers notification
- `customer.deleted` - Clears customer reference
- `charge.refunded` - Updates payment status

**Features**:
- Idempotent webhook processing
- Automatic subscription creation from checkout
- Proration handling for upgrades/downgrades
- Trial period management
- Customer portal integration

---

### Scheduling Service Integration

The subscriptions service integrates with the scheduling service for usage tracking:

**Event Flow**:
1. Client books appointment via scheduling service
2. Scheduling service publishes `AppointmentBooked` event
3. Subscriptions service consumes event
4. Usage metric `bookings_per_month` is incremented
5. If limit exceeded, booking may be rejected (via DB trigger)

**Database Trigger**:
A `check_plan_limits()` function enforces hard limits at the database level.

---

### Notifications Service Integration

**Event Flow**:
1. Stripe sends `trial_will_end` webhook
2. Subscriptions service processes webhook
3. Service publishes to `NotificationEventTopic`
4. Notifications service sends reminder email/push

**Integration**:
- Publishes `NotificationEvent` with appropriate payload
- Notification service handles delivery
- Trial ending notifications sent 3 days before trial ends

---

## Configuration

### Environment Variables

| Variable | Description |
|----------|-------------|
| `SECRET_KEY` | Application secret for auth |
| `STRIPE_SECRET_KEY` | Stripe API secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |

### Database

- **Database Name**: subscriptions
- **Migrations**: `./migrations`
- **Auto-migrations**: Enabled via Encore

### Cache

- **Cluster Name**: cache-subscriptions
- **Eviction Policy**: LRU
- **Cached Data**:
  - `plans/all_plans` - 30 day TTL

---

## Testing

Run tests:
```bash
cd server/subscriptions
go test -v ./...
```

---

## Error Handling

All API errors follow Encore's error format:
```json
{
  "code": "err_code",
  "message": "Human readable message"
}
```

**Error Codes**:
- `Unauthenticated` - User not logged in
- `PermissionDenied` - Insufficient permissions
- `NotFound` - Resource not found
- `InvalidArgument` - Invalid request data
- `FailedPrecondition` - Operation not allowed in current state
- `Internal` - Server error

---

## Rate Limiting

- No built-in rate limiting at service level
- Relies on Encore's infrastructure
- Consider adding API Gateway rate limits for production

---

## Security Considerations

1. **Authentication**: All endpoints require authentication except webhooks and health checks
2. **Authorization**: Role-based access (admin/owner for subscription management)
3. **Webhook Validation**: Stripe signature verification required
4. **Idempotency**: Webhook events deduplicated via database
5. **PCI Compliance**: All payment processing delegated to Stripe
6. **Audit Logging**: All subscription changes logged to `subscription_changes` and `subscription_audit_logs`
