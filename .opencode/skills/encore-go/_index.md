---
name: encore-go
description: Encore.go production patterns — micro-skill index (v5)
summary: "Encore.go service patterns: golden templates for service/endpoints/store/models/tests/migration, pubsub, secrets."
token_hint: summary_only
---
# Encore.go Micro-Skill Index

> **v5**: Agents load individual files listed in `task-routing.json`.
> This _index.md is for human reference only — never read during task execution.
> The `summary` frontmatter field is what skill-router reads when `load: summary_only`.

| Micro-Skill File | When to load |
|-----------------|-------------|
| `golden/service.md`   | Any new Encore service |
| `golden/endpoints.md` | Adding //encore:api handlers |
| `golden/store.md`     | DB query layer |
| `golden/logic.md`     | Pure business logic |
| `golden/models.md`    | Request/response/domain types |
| `golden/tests.md`     | Table-driven test patterns |
| `golden/migration.md` | SQL migration template |
| `pubsub/patterns.md`  | Pub/Sub topics + subscriptions |
| `secrets/patterns.md` | encore.dev/config secrets |

## Learned in Production
(Auto-appended by Reflector/Dreamer)
