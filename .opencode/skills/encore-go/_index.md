---
name: encore-go
description: Encore.go production patterns — micro-skill index (v4)
---
# Encore.go Micro-Skill Index

**v4 Note**: Agents do NOT read this file during implementation.
The skill-router agent pre-selects specific files and writes task-routing.json.
Implementing agents read task-routing.json and load ONLY the listed files.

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

## Learned in Production
(Auto-appended by Reflector/Dreamer)
