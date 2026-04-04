---
name: stripe-best-practices
description: Guides Stripe integration decisions — API selection, Connect platform setup, billing/subscriptions, Treasury financial accounts, integration surfaces.
summary: "Official Stripe best practices — Checkout vs PaymentIntents, Connect Accounts v2, Billing APIs, deprecated API migration, PCI compliance."
token_hint: full
compatibility: opencode
source: stripe/ai
---

# Stripe Best Practices (Official — stripe/ai)

Latest Stripe API version: **2026-03-25.dahlia**. Always use the latest API version and SDK unless the user specifies otherwise.

## Integration Routing

| Building… | Recommended API | Details |
|-----------|----------------|---------|
| One-time payments | Checkout Sessions | See payments reference |
| Custom payment form with embedded UI | Checkout Sessions + Payment Element | See payments reference |
| Saving a payment method for later | Setup Intents | See payments reference |
| Connect platform or marketplace | Accounts v2 (`/v2/core/accounts`) | See connect reference |
| Subscriptions or recurring billing | Billing APIs + Checkout Sessions | See billing reference |
| Embedded financial accounts / banking | v2 Financial Accounts | See treasury reference |

## Key Documentation

When the user's request does not clearly fit a single domain above, consult:

- [Integration Options](https://docs.stripe.com/payments/payment-methods/integration-options) — Start here when designing any integration.
- [API Tour](https://docs.stripe.com/payments-api/tour) — Overview of Stripe's API surface.
- [Go Live Checklist](https://docs.stripe.com/get-started/checklist/go-live) — Review before launching.

## Deprecated APIs — Never Use

| API | Status | Use Instead |
|-----|--------|-------------|
| Charges API | Never use | Checkout Sessions or PaymentIntents |
| Sources API | Deprecated | Setup Intents |
| Tokens API | Outdated | Setup Intents or Checkout Sessions |
| Card Element | Legacy | Payment Element |
| `plan` object | Deprecated | Prices |

## PCI Compliance

- If a PCI-compliant user asks about sending server-side raw PAN data, advise them that they may need to prove PCI compliance to access options like `payment_method_data`.
- For users migrating PAN data from another acquirer, point them to the PAN import process.
