---
name: learnings
summary: "Project-specific learnings auto-promoted by Dreamer. Check before any new feature."
token_hint: full
compatibility: opencode
---

# Learnings — Clockee Production Learnings

## Tier-3 Hard-Learned Rules (Auto-Promoted by Dreamer)

These rules were promoted from repeated production failures. They are non-negotiable.

### 1. Pub/Sub Topic Names Are Kebab-Case
**Source**: 3 production failures from topic name mismatch
```go
// CORRECT
var EventTopic = pubsub.NewTopic[*events.AgentEvent]("agent-events", ...)

// WRONG — camelCase causes silent delivery failure
var EventTopic = pubsub.NewTopic[*events.AgentEvent]("agentEvents", ...)
```

### 2. Encore Service Init Order
**Source**: Race condition in service startup
- Package-level `var` declarations are initialized before `init()` functions
- Databases are available in `init()` but not before package-level variable initialization
- Use `init()` for startup logic, not package-level function calls that depend on DB

### 3. Stripe Webhook Must Return 200 Immediately
**Source**: Stripe retries causing duplicate processing
- Validate signature → return 200 → process asynchronously via pub/sub
- Never do heavy processing in the webhook handler
- Use idempotency keys (`event.ID`) to prevent duplicate processing

### 4. Frontend Token Refresh Must Be Deduplicated
**Source**: Concurrent API calls causing multiple refresh requests
- Use a shared `Promise` (`refreshPromise`) to prevent concurrent refreshes
- Check expiry with 30-second buffer before refreshing

### 5. Organization Resolution Must Use JWT, Not Client Input
**Source**: IDOR vulnerability from trusting client-supplied org ID
- Always extract user ID from JWT via `auth.UserID(ctx)`
- Verify user membership in the organization before any operation
- Never trust `req.OrganizationID` without validation

## Project-Specific Patterns

### Multi-Database Architecture
- Each Encore service has its own PostgreSQL database
- Cross-service communication via pub/sub events, not direct DB queries
- Shared types in `shared/entities/` and `shared/dto/`

### Auth Flow
- JWT access tokens (10 min) + refresh tokens (14 days)
- Token families with rotation and reuse detection
- Progressive account lockout (5 fails → 30 min)

### Frontend Architecture
- `:org` URL param for multi-tenant routing
- Two-layer guards: `ProtectedRouteGuard` → `OrganizationGuard`
- OrganizationGuard checks: org exists → onboarding complete → subscription active

## How Learnings Are Updated

1. **Dreamer agent** runs after every task (Phase 5)
2. **Promotes patterns** that appear in 3+ sessions to Tier-3
3. **De-rates heuristics** with override_rate > 30%
4. **Quarantines** low-confidence facts (< 0.6) after 14 days
