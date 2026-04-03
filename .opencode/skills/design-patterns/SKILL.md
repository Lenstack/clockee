---
name: design-patterns
description: Established architecture patterns – auto-mutated by Dreamer
compatibility: opencode
metadata:
  audience: developers
  workflow: architecture
  tags: [patterns, architecture, design]
---

# Design Patterns Skill (v3 – Auto-Mutation Enabled)

## Established Patterns

### Service Layer Separation (Golden)
- `endpoints.go`: HTTP boundary only — validate + delegate
- `logic.go`: pure business rules — no DB, no HTTP
- `store.go`: DB access only — no business logic
- `service.go`: DI wiring only

### Three-State UI (Golden)
Every client component that shows fetched data MUST render: Loading → Error → Empty → Data.
No exceptions.

### Contract-First Frontend (Golden)
Frontend reads Encore-generated TypeScript client. Never invents types.
Run `encore gen client typescript` before any frontend work begins.

### Hot-State Planning (Golden) — ⓐ v3
Planner reads `project-map.json` before any raw file scan.
Only scans raw files for domains listed in `dirty_domains`.

## Anti-patterns

### God Service
One service with 30+ endpoints. Break by domain.

### Client-Side Secrets
Never store auth tokens in localStorage. Use httpOnly cookies.

### OFFSET Pagination
Always use keyset (cursor) pagination. OFFSET is O(N) at the DB.

### Monolithic Skill Loading
Never load an entire 800-line SKILL.md when only a 40-line micro-skill is needed.
Always read `_index.md` first, then load only the relevant micro-skill.

## Learned in Production
(Auto-appended by Dreamer — edit:true mutation)
