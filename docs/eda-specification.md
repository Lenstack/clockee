# Clockee EDA Architecture Specification

## Overview

This document defines the Event-Driven Architecture (EDA) for Clockee microservices using Encore.pub/sub.

## Table of Contents
1. [Microservices Overview](#microservices-overview)
2. [Event Topics](#event-topics)
3. [Publish/Subscribe Matrix](#publishsubscribe-matrix)
4. [Event Definitions](#event-definitions)
5. [Implementation Status](#implementation-status)
6. [Future Improvements](#future-improvements)

---

## Microservices Overview

| Service | Purpose | Key Entities |
|---------|---------|---------------|
| **authentication** | User auth, sessions | users, sessions, api_keys |
| **organizations** | Multi-tenant orgs | organizations, members, invitations |
| **customers** | CRM, contacts | customers, notes, loyalty, referrals |
| **scheduling** | Appointments, availability | appointments, services, staff, locations |
| **payments** | Payment processing | payments, refunds, invoices, cards |
| **subscriptions** | Billing, plans | plans, subscriptions, packages, memberships |
| **usage** | Analytics, metrics | analytics_events, daily_metrics |
| **messaging** | Chat, conversations | conversations, messages |
| **notifications** | Alerts, in-app | notifications, preferences |
| **agents** | AI bot, knowledge | agents, knowledge_sources |
| **integrations** | External APIs | integrations, webhooks |

---

## Event Topics

### Existing Topics (12)

| Topic | Domain | Delivery |
|-------|--------|----------|
| `SchedulingEventTopic` | scheduling | AtLeastOnce |
| `PaymentEventTopic` | payment | AtLeastOnce |
| `MessagingEventTopic` | messaging | AtLeastOnce |
| `NotificationEventTopic` | notification | AtLeastOnce |
| `UsageEventTopic` | usage | AtLeastOnce |
| `AgentEventTopic` | agent | AtLeastOnce |
| `KnowledgeEventTopic` | knowledge | AtLeastOnce |
| `ReviewEventTopic` | review | AtLeastOnce |
| `InvoiceEventTopic` | invoice | AtLeastOnce |
| `SubscriptionEventTopic` | subscription | AtLeastOnce |
| `UserEventTopic` | auth | AtLeastOnce |
| `OrganizationEventTopic` | organization | AtLeastOnce |

### Recommended New Topics

| Topic | Domain | Purpose |
|-------|--------|---------|
| `CustomerEventTopic` | customer | Customer lifecycle events |
| `IntegrationEventTopic` | integration | External service events |

---

## Publish/Subscribe Matrix

### Current State

| Service | Publishes | Subscribes | Status |
|---------|-----------|------------|--------|
| authentication | UserEventTopic, NotificationEventTopic | — | ✅ |
| organizations | OrganizationEventTopic | — | ✅ |
| messaging | MessagingEventTopic, NotificationEventTopic, AgentEventTopic, UsageEventTopic | MessagingEventTopic | ✅ |
| usage | UsageEventTopic | — | ✅ |
| notifications | — | NotificationEventTopic, UsageEventTopic | ✅ |
| agents | — | AgentEventTopic, KnowledgeEventTopic | ✅ |
| subscriptions | NotificationEventTopic | — | ⚠️ Partial |
| scheduling | — | — | ❌ Missing |
| payments | — | — | ❌ Missing |
| customers | — | — | ❌ Missing |
| integrations | — | — | ❌ Missing |

### Target State

| Service | Publishes | Subscribes | Status |
|---------|-----------|------------|--------|
| authentication | UserEventTopic, NotificationEventTopic | — | ✅ |
| organizations | OrganizationEventTopic | UserEventTopic | ✅ |
| customers | CustomerEventTopic | OrganizationEventTopic | 🔄 |
| scheduling | SchedulingEventTopic | — | 🔄 |
| payments | PaymentEventTopic | SchedulingEventTopic | 🔄 |
| subscriptions | SubscriptionEventTopic, NotificationEventTopic | PaymentEventTopic | 🔄 |
| usage | UsageEventTopic | SchedulingEventTopic, PaymentEventTopic | ✅ |
| messaging | MessagingEventTopic, NotificationEventTopic, AgentEventTopic, UsageEventTopic | SchedulingEventTopic, PaymentEventTopic | ✅ |
| notifications | — | All Topics | ✅ |
| agents | AgentEventTopic, KnowledgeEventTopic | MessagingEventTopic | ✅ |
| integrations | IntegrationEventTopic | — | 🔄 |

---

## Event Definitions

### 1. Scheduling Events

**Published by:** scheduling service

| Event | Trigger | Payload |
|-------|----------|----------|
| `scheduling.appointment.created` | POST /appointments | service_id, customer_id, start_time, staff_id, location_id |
| `scheduling.appointment.confirmed` | Appointment status → confirmed | appointment_id, customer_id |
| `scheduling.appointment.completed` | Appointment status → completed | appointment_id, customer_id, revenue |
| `scheduling.appointment.cancelled` | Appointment status → cancelled | appointment_id, customer_id, reason |
| `scheduling.appointment.rescheduled` | Appointment time/staff changed | appointment_id, old_time, new_time |
| `scheduling.appointment.no_show` | Marked as no_show | appointment_id, customer_id |
| `scheduling.waitlist.slot_available` | Slot freed up | service_id, customer_id, position |

**Subscribed by:**
- notifications → Send reminder/follow-up emails
- usage → Track booking counts for plan limits
- messaging → Trigger AI conversation updates

### 2. Payment Events

**Published by:** payments service

| Event | Trigger | Payload |
|-------|----------|----------|
| `payment.payment.succeeded` | Payment captured | appointment_id, amount, customer_id |
| `payment.payment.failed` | Payment declined | appointment_id, amount, reason |
| `payment.refund.issued` | Refund processed | payment_id, amount, reason |
| `payment.subscription.changed` | Subscription status change | subscription_id, old_status, new_status |
| `payment.invoice.paid` | Invoice settled | invoice_id, amount |

**Subscribed by:**
- subscriptions → Update subscription status
- usage → Track payment-related metrics
- notifications → Send receipt/confirmation
- scheduling → Update appointment payment_status

### 3. Customer Events

**Published by:** customers service (NEW)

| Event | Trigger | Payload |
|-------|----------|----------|
| `customer.created` | POST /customers | customer_id, email, source |
| `customer.updated` | PUT /customers/:id | customer_id, changed_fields |
| `customer.blocked` | Customer marked blocked | customer_id, reason |
| `customer.deleted` | DELETE /customers/:id | customer_id |
| `customer.loyalty.earned` | Points earned | customer_id, points, source |
| `customer.loyalty.redeemed` | Points redeemed | customer_id, points, reward |
| `customer.referral.completed` | Referral completed | referrer_id, referee_id, reward |

**Subscribed by:**
- organizations → Sync customer org relationship
- notifications → Welcome campaigns, loyalty updates
- messaging → Update customer context in conversations

### 4. Subscription Events

**Published by:** subscriptions service (ENHANCED)

| Event | Trigger | Payload |
|-------|----------|----------|
| `subscription.created` | Subscription activated | subscription_id, plan_id, org_id |
| `subscription.updated` | Plan changed | subscription_id, old_plan, new_plan |
| `subscription.paused` | Subscription paused | subscription_id, resume_date |
| `subscription.resumed` | Subscription resumed | subscription_id |
| `subscription.cancelled` | Subscription cancelled | subscription_id, cancel_reason, effective_date |
| `subscription.renewed` | Renewal successful | subscription_id, period_start, period_end |
| `subscription.trial.started` | Trial started | subscription_id, trial_end |
| `subscription.trial.ending` | Trial ending in 3 days | subscription_id, trial_end |
| `subscription.payment.failed` | Payment failed | subscription_id, amount, attempt |

**Subscribed by:**
- organizations → Update org plan/limits
- usage → Reset usage for new billing period
- notifications → Send renewal reminders, upgrade prompts

### 5. Usage Events

**Published by:** usage service (EXISTING)

| Event | Trigger | Payload |
|-------|----------|----------|
| `usage.metric.recorded` | Usage incremented | organization_id, metric_key, delta, period |
| `usage.limit.approaching` | Usage >= 80% | organization_id, metric_key, current, limit |
| `usage.limit.exceeded` | Usage > 100% | organization_id, metric_key, current, limit |

**Subscribed by:**
- notifications → Send limit warning/alerts (✅ implemented)
- subscriptions → Check if action blocked

---

## Implementation Status

### Completed ✅
- [x] usage service publishes to UsageEventTopic
- [x] notifications service subscribes to UsageEventTopic
- [x] Event constructors in shared/events/publishers.go

### In Progress 🔄
- [ ] scheduling service publishes SchedulingEventTopic
- [ ] payments service publishes PaymentEventTopic  
- [ ] customers service publishes CustomerEventTopic (new topic)
- [ ] subscriptions service uses usage microservice + publishes events

### Not Started ❌
- [ ] integrations service publishes IntegrationEventTopic
- [ ] Additional subscribers for new events

---

## Event Flow Examples

### Booking Flow
```
1. Client books appointment → scheduling service
2. scheduling saves appointment
3. scheduling publishes: scheduling.appointment.created
4. notifications subscribes → sends confirmation email
5. usage subscribes → increments 'bookings' metric
6. messaging subscribes → updates customer's conversation context
```

### Payment Flow
```
1. Client pays → payments service
2. payments processes payment
3. payments publishes: payment.payment.succeeded
4. subscriptions subscribes → updates subscription status
5. notifications subscribes → sends receipt
6. usage subscribes → tracks revenue metrics
7. scheduling subscribes → updates appointment payment_status
```

### Subscription Flow
```
1. Client subscribes → subscriptions service
2. subscriptions creates subscription
3. subscriptions publishes: subscription.created
4. organizations subscribes → enables plan features
5. usage subscribes → initializes usage tracking
6. notifications subscribes → sends welcome email
```

---

## Appendix: Event Naming Convention

All events follow: `{domain}.{entity}.{action}` pattern

Examples:
- `scheduling.appointment.created`
- `payment.payment.succeeded`  
- `customer.loyalty.earned`
- `subscription.trial.ending`

This ensures:
- Consistent naming across services
- Easy filtering by domain/entity
- Clear action semantics