---
name: stripe-billing
description: Stripe Billing APIs — subscriptions, recurring billing, usage-based pricing, Customer Portal, SaaS patterns.
summary: "When to use Billing APIs, Checkout Sessions with subscription mode, Customer Portal for self-service, traps to avoid."
token_hint: full
compatibility: opencode
source: stripe/ai
---

# Stripe Billing (Official — stripe/ai)

## When to Use Billing APIs

If the user has a recurring revenue model (subscriptions, usage-based billing, seat-based pricing), use the Billing APIs to plan their integration instead of a direct PaymentIntent integration.

Review the Subscription Use Cases and SaaS guide to find the right pattern for the user's pricing model.

## Recommended Frontend Pairing

Combine Billing APIs with Stripe Checkout for the payment frontend. Checkout Sessions support `mode: 'subscription'` and handle the initial payment, trial management, and proration automatically.

For self-service subscription management (upgrades, downgrades, cancellation, payment method updates), recommend the **Customer Portal**.

## Traps to Avoid

- Don't build manual subscription renewal loops using raw PaymentIntents. Use the Billing APIs which handle renewal, retry logic, and dunning automatically.
- Don't use the deprecated `plan` object. Use **Prices** instead.

## Clockee-Specific Billing Patterns

Clockee uses Stripe Billing for:
- **Plan management** — `plans` + `plan_features` tables synced with Stripe Price IDs
- **Checkout sessions** — `POST /organizations/:id/subscriptions/checkout` creates Checkout Sessions with `mode: 'subscription'`
- **Customer Portal** — `POST /organizations/:id/subscriptions/portal` for self-service billing management
- **Webhook handling** — 10+ Stripe event types processed idempotently via `subscription_events` table
- **Refunds** — `POST /organizations/:id/subscriptions/refund` with owner-only access

### Webhook Events Handled

| Event | Action |
|-------|--------|
| `checkout.session.completed` | Activate subscription |
| `customer.subscription.created` | Create subscription record |
| `customer.subscription.updated` | Update plan/features |
| `customer.subscription.deleted` | Cancel subscription, downgrade features |
| `invoice.paid` | Record payment, update usage |
| `invoice.payment_failed` | Notify org, retry logic |
| `invoice.created` | Pre-invoice validation |
| `customer.subscription.trial_will_end` | Notify org of trial expiry |
| `customer.deleted` | Clean up customer record |
| `charge.refunded` | Process refund, adjust ledger |
