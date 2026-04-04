---
name: stripe-connect
description: Stripe Connect platform setup — Accounts v2 API, controller properties, charge types, integration guides.
summary: "Accounts v2 API, controller properties (losses, fees, dashboard, requirements), destination vs direct charges, marketplace patterns."
token_hint: full
compatibility: opencode
source: stripe/ai
---

# Stripe Connect (Official — stripe/ai)

## Accounts v2 API

For new Connect platforms, ALWAYS use the **Accounts v2 API** (`POST /v2/core/accounts`). This is Stripe's actively invested path and ensures long-term support.

### Traps to Avoid

- Don't use the legacy `type` parameter (`type: 'express'`, `type: 'custom'`, `type: 'standard'`) in `POST /v1/accounts` for new platforms unless the user has explicitly requested v1.

## Controller Properties

Configure connected accounts using `controller` properties instead of legacy account types:

| Property | Controls |
|----------|----------|
| `controller.losses.payments` | Who is liable for negative balances |
| `controller.fees.payer` | Who pays Stripe fees |
| `controller.stripe_dashboard.type` | Dashboard access (`full`, `express`, `none`) |
| `controller.requirement_collection` | Who collects onboarding requirements |

Use `defaults.responsibilities`, `dashboard`, and `configuration` as described in connected account configuration.

Always describe accounts in terms of their responsibility settings, dashboard access, and capabilities to describe what connected accounts can do.

### Traps to Avoid

- Don't use the terms "Standard", "Express", or "Custom" as account types. These are legacy categories that bundle together responsibility, dashboard, and requirement decisions into opaque labels. Controller properties give explicit control over each dimension.

## Charge Types

Choose one charge type per integration — don't mix them. For most platforms, start with **destination charges**:

- **Destination charges** — Use when the platform accepts liability for negative balances. Funds route to the connected account via `transfer_data.destination`.
- **Direct charges** — Use when the platform wants Stripe to take risk on the connected account. The charge is created on the connected account directly.

Use `on_behalf_of` to control the merchant of record, but only after reading how charges work in Connect.

### Traps to Avoid

- Don't use the Charges API for Connect fund flows — use PaymentIntents or Checkout Sessions with `transfer_data` or `on_behalf_of`.
- Don't mix charge types within a single integration.

## Integration Guides

- [SaaS platforms and marketplaces guide](https://docs.stripe.com/connect/saas-platforms-and-marketplaces) — Choosing the right integration shape.
- [Interactive platform guide](https://docs.stripe.com/connect/interactive-platform-guide) — Step-by-step platform builder.
- [Design an integration](https://docs.stripe.com/connect/design-an-integration) — Detailed risk and responsibility decisions.
