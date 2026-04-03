---
name: encore-go
description: Encore.go production patterns — micro-skill index
compatibility: opencode
metadata:
  audience: backend-developers
  workflow: backend
  tags: [go, encore, backend, api, database]
---

# Encore.go Skill — Micro-Skill Index (ⓑ Context Router)

Agents: do NOT load this entire directory. Load ONLY the micro-skill you need.

| Micro-Skill File | When to load |
|-----------------|-------------|
| `golden/service.md` | Any new Encore service from scratch |
| `golden/endpoints.md` | Adding //encore:api handlers |
| `golden/store.md` | DB query layer patterns |
| `golden/logic.md` | Pure business logic patterns |
| `golden/models.md` | Go request/response/domain types |
| `golden/tests.md` | Table-driven test patterns |
| `golden/migration.md` | SQL migration golden template |
| `pubsub/patterns.md` | Pub/Sub topics + subscriptions |
| `secrets/patterns.md` | encore.dev/config secrets |

## Philosophy
Encore is a backend framework where infrastructure is declared as Go code.
Every resource — databases, Pub/Sub topics, secrets — is declared in Go, not config files.

## Learned in Production
(Auto-updated by Reflector and Dreamer agents)
