---
name: design-patterns
description: Established architecture patterns – auto-updated by Reflector + Dreamer
compatibility: opencode
metadata:
  audience: developers
  workflow: architecture
  tags: [patterns, architecture, design]
---

# Design Patterns Skill (v2)

## Established Patterns

### Service Layer Separation (Golden)
- `endpoints.go`: HTTP boundary only — validate + delegate
- `logic.go`: pure business rules — no DB, no HTTP
- `store.go`: DB access only — no business logic
- `service.go`: DI wiring only

### Three-State UI (Golden)
Every client component that shows fetched data MUST render: Loading → Error → Empty → Data.
No exceptions. The orchestrator's code-reviewer checks for all three states.

### Contract-First Frontend (Golden)
Frontend reads Encore-generated TypeScript client. Never invents types.
Run `encore gen client typescript` before any frontend work begins.

## Anti-patterns

### God Service
One service with 30+ endpoints. Break by domain.

### Client-Side Secrets
Never store auth tokens in localStorage. Use httpOnly cookies.

### OFFSET Pagination
Always use keyset (cursor) pagination. OFFSET is O(N) at the DB.

## Learned in Production
(Auto-appended by Reflector and Dreamer)
