---
name: stripe-treasury
description: Stripe Treasury — v2 Financial Accounts API for embedded banking, account/routing numbers, money movement.
summary: "v2 Financial Accounts API, embedded financial accounts, legacy v1 Treasury migration."
token_hint: full
compatibility: opencode
source: stripe/ai
---

# Stripe Treasury (Official — stripe/ai)

## v2 Financial Accounts API

For embedded financial accounts (bank accounts, account and routing numbers, money movement), use the **v2 Financial Accounts API** (`POST /v2/core/vault/financial_accounts`). This is required for new integrations.

For Financial Accounts for platforms concepts and guides, see the Financial Accounts for platforms overview.

## Legacy v1 Treasury

Don't use the v1 Treasury Financial Accounts API (`POST /v1/treasury/financial_accounts`) for new integrations. Existing v1 integrations continue to work.

## Clockee Relevance

Clockee currently does not use Stripe Treasury. This skill is included for future reference when implementing:
- Platform payouts to connected accounts
- Embedded banking features
- Balance management for organizations
- Automated money movement between platform and connected accounts
