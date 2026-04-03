---
name: observability
description: Logging, tracing, and alerting patterns for Encore services
compatibility: opencode
metadata:
  audience: backend-developers
  workflow: backend
  tags: [observability, logging, tracing, encore]
---

# Observability Skill (v2)

## Structured Logging (rlog)
```go
// Always key-value pairs — never fmt.Sprintf inside rlog calls
rlog.Info("resource created", "id", r.ID, "owner", uid, "ms", elapsed.Milliseconds())
rlog.Warn("retry attempt", "attempt", n, "resource", id)
rlog.Error("payment failed", "order_id", order.ID, "err", err)
```

## Log Level Guide
| Level | When to use |
|-------|-------------|
| Debug | Never in production code |
| Info  | State changes that matter (resource created, user authenticated) |
| Warn  | Recoverable issues (retry, deprecated feature used) |
| Error | Unrecoverable — user impact guaranteed |

## What NOT to Log
- Passwords, tokens, API keys
- Full request/response bodies (may contain PII)
- Stack traces in user-facing error messages

## Performance Budgets (document per service)
- Read endpoints: p95 < 100ms
- Write endpoints: p95 < 500ms
- Error rate threshold: > 1% sustained = alert
