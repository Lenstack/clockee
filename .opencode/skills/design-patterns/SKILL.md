---
name: design-patterns
description: Established architecture patterns – auto-updated by Reflector and Dreamer
compatibility: opencode
metadata:
  audience: developers
  workflow: architecture
  tags: [patterns, architecture, design]
---

# Design Patterns Skill

This file is auto-maintained by the Reflector and Dreamer agents.
Patterns here have been validated through real production sessions.

## Established Patterns

### Repository Pattern (Go)
Separate DB query functions into a `store.go` file. Never query DB from endpoint handlers.
Business logic lives in `logic.go` and calls store functions.

### Optimistic UI (React)
For mutations that rarely fail, update UI immediately and revert on error.
Use SWR mutate with optimistic data argument.

### Feature Flag Pattern
Wrap risky features behind a simple boolean config:
```go
var flags struct {
    EnableNewCheckout bool
}
// Check: if flags.EnableNewCheckout { ... }
```

## Anti-patterns (avoid)

### God Service
A single Encore service with 30+ endpoints and 20+ DB tables.
Break into domain-specific services instead.

### Client-side Secrets
Never store Encore auth tokens or API keys in localStorage.
Use httpOnly cookies managed server-side.

## Learned in Production
(Auto-appended by Reflector and Dreamer agents after each session)

