---
name: stripe-upgrade
description: Guide for upgrading Stripe API versions and SDKs.
summary: "API versioning, SDK versioning, Stripe.js versioning, upgrade checklist, testing API version changes."
token_hint: full
compatibility: opencode
source: stripe/ai
---

# Stripe Upgrade Guide (Official — stripe/ai)

Latest Stripe API version: **2026-03-25.dahlia**

## Understanding Stripe API Versioning

Stripe uses date-based API versions (e.g., `2026-03-25.dahlia`, `2025-08-27.basil`, `2024-12-18.acacia`). Your account's API version determines request/response behavior.

### Types of Changes

**Backward-Compatible Changes** (don't require code updates):
- New API resources
- New optional request parameters
- New properties in existing responses
- Changes to opaque string lengths (e.g., object IDs)
- New webhook event types

**Breaking Changes** (require code updates):
- Field renames or removals
- Behavioral modifications
- Removed endpoints or parameters

Review the [API Changelog](https://docs.stripe.com/changelog) for all changes between versions.

## Server-Side SDK Versioning

### Strongly-Typed Languages (Go, Java, .NET)

These use a fixed API version matching the SDK release date. **Don't set a different API version** for strongly-typed languages because response objects might not match the strong types in the SDK. Instead, update the SDK to target a new API version.

### Best Practice

Always specify the API version you're integrating against in your code instead of relying on your account's default API version.

## Stripe.js Versioning

Stripe.js uses an evergreen model with major releases (Acacia, Basil, Clover, Dahlia) on a biannual basis.

### Loading Versioned Stripe.js

**Via Script Tag:**
```html
<script src="https://js.stripe.com/dahlia/stripe.js"></script>
```

**Via npm:**
```bash
npm install @stripe/stripe-js
```

### API Version Pairing

Each Stripe.js version automatically pairs with its corresponding API version:
- Dahlia Stripe.js uses `2026-03-25.dahlia` API
- Acacia Stripe.js uses `2024-12-18.acacia` API

You can't override this association.

## Upgrade Checklist

1. Review the [API Changelog](https://docs.stripe.com/changelog) for changes between your current and target versions
2. Check [Upgrades Guide](https://docs.stripe.com/upgrades) for migration guidance
3. Update server-side SDK package version (e.g., `go get github.com/stripe/stripe-go/v83`)
4. Update the `apiVersion` parameter in your Stripe client initialization
5. Test your integration against the new API version using the `Stripe-Version` header
6. Update webhook handlers to handle new event structures
7. Update Stripe.js script tag or npm package version if needed
8. Store Stripe object IDs in databases that accommodate up to 255 characters (case-sensitive collation)

## Testing API Version Changes

Use the `Stripe-Version` header to test your code against a new version without changing your default:

```bash
curl https://api.stripe.com/v1/customers \
  -u sk_test_xxx: \
  -H "Stripe-Version: 2026-03-25.dahlia"
```

## Important Notes

- Your webhook listener should handle unfamiliar event types gracefully
- Test webhooks with the new version structure before upgrading
- Breaking changes are tagged by affected product areas (Payments, Billing, Connect, etc.)
- Multiple API versions coexist simultaneously, enabling staged adoption
