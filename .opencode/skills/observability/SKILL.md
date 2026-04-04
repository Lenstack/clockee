---
name: observability
summary: "Encore traces, structured logging, metrics, alerting setup, error rate SLOs."
token_hint: full
compatibility: opencode
---

# Observability — Clockee Encore

## Structured Logging (rlog)

Encore provides `rlog` — structured, contextual logging. Never use `fmt.Println`.

```go
import "encore.dev/rlog"

// Info — normal operational logging
rlog.Info("service created", "service_id", id, "org_id", orgID, "name", req.Name)

// Warning — something unexpected but not critical
rlog.Warn("service price is zero", "service_id", id)

// Error — something failed
rlog.Error("failed to create service", "error", err, "org_id", orgID, "request", req)

// Debug — development only
rlog.Debug("query executed", "duration_ms", elapsed.Milliseconds(), "rows", count)
```

### Logging Rules
1. **Include context**: Always log `org_id`, `user_id` when available
2. **Log at the boundary**: Log at endpoint entry/exit, not in every helper
3. **Never log secrets**: No passwords, tokens, API keys in log output
4. **Use structured fields**: Key-value pairs, not formatted strings
5. **Error logs include cause**: `rlog.Error("msg", "error", err)`

## Encore Tracing

Encore auto-instruments:
- All API calls (request/response, latency)
- Database queries (duration, rows affected)
- Pub/Sub events (publish, consume, processing time)
- External HTTP calls

View traces at: `https://<app>.encoreapi.com/traces`

## Metrics

```go
import "encore.dev/metrics"

// Counter — monotonically increasing
var apiCalls = metrics.NewCounter("api_calls_total", metrics.CounterConfig{
    Labels: []string{"endpoint", "status"},
})

// Gauge — current value
var activeConnections = metrics.NewGauge("active_connections", metrics.GaugeConfig{})

// Histogram — distribution of values
var requestDuration = metrics.NewHistogram("request_duration_ms", metrics.HistogramConfig{
    Buckets: []float64{1, 5, 10, 25, 50, 100, 250, 500, 1000},
})

// Record metrics
apiCalls.Inc(map[string]string{"endpoint": "CreateService", "status": "200"})
requestDuration.Observe(duration.Milliseconds(), nil)
```

## Clockee-Specific Metrics to Track

| Metric | Type | Purpose |
|--------|------|---------|
| `bookings_total` | Counter | Total appointments booked |
| `ai_booking_success_rate` | Gauge | % of AI conversations resulting in booking |
| `messaging_latency_ms` | Histogram | Time from inbound message to AI response |
| `stripe_webhook_errors` | Counter | Failed Stripe webhook processing |
| `auth_login_failures` | Counter | Failed login attempts (security monitoring) |
| `active_organizations` | Gauge | Organizations with activity in last 24h |

## SSE Metrics (shared/sse.go)

The SSE hub already tracks:
- Active connections per channel
- Messages sent per second
- Reconnection rate
- Heartbeat latency

## Alerting SLOs

| SLO | Target | Alert Threshold |
|-----|--------|----------------|
| API availability | 99.9% | < 99.5% over 5 min |
| P95 latency | < 500ms | > 1000ms over 5 min |
| Error rate | < 0.1% | > 1% over 5 min |
| Auth lockout rate | < 5% | > 10% over 15 min |
| Stripe webhook success | 100% | Any failure |
