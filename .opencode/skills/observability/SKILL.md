---
name: observability
description: Logging, tracing, and metrics patterns for Encore services
compatibility: opencode
metadata:
  audience: backend-developers
  workflow: backend
  tags: [observability, logging, tracing, metrics]
---

# Observability Skill

## Structured Logging (Encore rlog)
```go
import "encore.dev/rlog"

// Always log with key-value pairs (never fmt.Sprintf in log calls)
rlog.Info("order processed",
    "order_id", order.ID,
    "user_id",  string(uid),
    "amount",   order.Total,
    "duration", time.Since(start).Milliseconds(),
)

// Error: always include the error
rlog.Error("payment failed", "order_id", order.ID, "err", err)
```

## Log Levels – When to Use
| Level | When |
|-------|------|
| Debug | Local dev only. Never in production paths. |
| Info  | Significant state changes (order created, user authenticated) |
| Warn  | Recoverable issues (retry attempt, deprecated field used) |
| Error | Unrecoverable errors that affect users |

## Tracing (Encore auto-traces, add custom spans for complex logic)
```go
import "encore.dev/trace"

func (s *Service) processOrder(ctx context.Context, order *Order) error {
    span := trace.StartSpan(ctx, "process-payment")
    defer span.End()

    span.SetAttribute("order_id", order.ID)
    span.SetAttribute("amount", order.Total)
    // ... processing
}
```

## Error Rate Alerting (document thresholds)
Add to ADR or README for each service:
- P95 latency budget: <100ms for reads, <500ms for writes
- Error rate threshold: >1% sustained → alert

