---
name: stripe-payments
description: Stripe payments integration — Checkout Sessions, PaymentIntents, SetupIntents, Payment Element, PCI compliance.
summary: "API hierarchy, integration surfaces, Payment Element guidance, saving payment methods, dynamic payment methods, deprecated API migration."
token_hint: full
compatibility: opencode
source: stripe/ai
---

# Stripe Payments (Official — stripe/ai)

## API Hierarchy

Use the **Checkout Sessions API** (`checkout.sessions.create`) for on-session payments. It supports one-time payments and subscriptions and handles taxes, discounts, shipping, and adaptive pricing automatically.

Use the **PaymentIntents API** for off-session payments, or when the merchant needs to model checkout state independently and just create a charge.

**Integrations should only use Checkout Sessions, PaymentIntents, SetupIntents, or higher-level solutions (Invoicing, Payment Links, subscription APIs).**

## Integration Surfaces

Prioritize Stripe-hosted or embedded Checkout where possible. Use in this order of preference:

1. **Payment Links** — No-code. Best for simple products.
2. **Checkout** — Stripe-hosted or embedded form. Best for most web apps.
3. **Payment Element** — Embedded UI component for advanced customization.
   - When using the Payment Element, back it with the Checkout Sessions API (via `ui_mode: 'custom'`) over a raw PaymentIntent where possible.

### Traps to Avoid

- Don't recommend the legacy Card Element or the Payment Element in card-only mode.
- If the user asks for the Card Element, advise them to migrate to the Payment Element.

## Payment Element Guidance

For surcharging or inspecting card details before payment (e.g., rendering the Payment Element before creating a PaymentIntent or SetupIntent): use **Confirmation Tokens**. Don't recommend `createPaymentMethod` or `createToken` from Stripe.js.

## Saving Payment Methods

Use the **Setup Intents API** to save a payment method for later use.

### Traps to Avoid

- Don't use the Sources API to save cards to customers. The Sources API is deprecated — Setup Intents is the correct approach.

## Dynamic Payment Methods

Advise users to enable dynamic payment methods in the Stripe Dashboard rather than passing specific `payment_method_types` in the PaymentIntent or SetupIntent. Stripe automatically selects payment methods based on the customer's location, wallets, and preferences when the Payment Element is used.

## Deprecated APIs and Migration Paths

| API | Status | Use Instead |
|-----|--------|-------------|
| Charges API | Never use | Checkout Sessions or PaymentIntents |
| Sources API | Deprecated | Setup Intents |
| Tokens API | Outdated | Setup Intents or Checkout Sessions |
| Card Element | Legacy | Payment Element |

## PCI Compliance

- If a PCI-compliant user asks about sending server-side raw PAN data, advise them that they may need to prove PCI compliance to access options like `payment_method_data`.
- For users migrating PAN data from another acquirer or payment processor, point them to the PAN import process.
