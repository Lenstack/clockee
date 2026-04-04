---
name: stripe-projects
description: Stripe Projects CLI for provisioning software stacks and bootstrapping from a coding agent.
summary: "Stripe Projects CLI — stripe projects init, stack provisioning, local project skills."
token_hint: summary_only
compatibility: opencode
source: stripe/ai
---

# Stripe Projects (Official — stripe/ai)

Stripe Projects is a CLI for provisioning software stacks.

Docs: https://docs.stripe.com/projects

## Installation

```bash
# Homebrew
brew install stripe/stripe-cli/stripe && stripe plugin install projects

# Other installation options: https://docs.stripe.com/stripe-cli/install
```

## Usage

```bash
stripe projects init
```

After `stripe projects init`, prefer the local project skills it creates.

## Clockee Relevance

Clockee manages Stripe integration manually via the `subscriptions/` service. Stripe Projects is not currently used but could be adopted for:
- Bootstrapping new Stripe-connected microservices
- Provisioning Stripe test environments
- Generating Stripe webhook handler scaffolding
