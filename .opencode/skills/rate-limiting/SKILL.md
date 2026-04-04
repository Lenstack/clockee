---
name: rate-limiting
description: Rate limiting patterns — sliding window via DB, progressive account lockout, WebSocket rate limiting, SSE client eviction.
summary: "authentication rate limiting (60 req/min, 5 fails → 30 min lockout), WebSocket rate limiting (50 msg/sec), SSE buffer overflow eviction."
token_hint: full
compatibility: opencode
---

# Rate Limiting — Clockee

## Architecture

Clockee implements rate limiting at multiple layers:

| Layer | Mechanism | Limit | Purpose |
|-------|-----------|-------|---------|
| **Auth API** | Sliding window via DB | 60 req/min per user | Prevent brute force |
| **Login attempts** | Progressive lockout | 5 fails → 30 min lockout | Prevent credential stuffing |
| **WebSocket** | Token bucket per client | 50 msg/sec per client | Prevent abuse |
| **SSE** | Buffer overflow eviction | 256 events per client buffer | Prevent slow client DoS |
| **Hub capacity** | Max clients per hub | 10,000 (SSE) / 100,000 (WS) | Prevent resource exhaustion |

## Auth Rate Limiting (Sliding Window)

### Database Schema

```sql
CREATE TABLE IF NOT EXISTS rate_limit_buckets (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL,
    action      TEXT NOT NULL,           -- 'login', 'signup', 'password_reset'
    tokens      INT NOT NULL,
    window_start TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_user_action ON rate_limit_buckets(user_id, action);
```

### Sliding Window Algorithm

```go
func (s *Server) checkRateLimit(ctx context.Context, userID, action string) error {
    now := time.Now()
    windowStart := now.Add(-1 * time.Minute)

    // Get or create bucket
    var tokens int
    err := sqldb.QueryRow(ctx, `
        SELECT tokens FROM rate_limit_buckets
        WHERE user_id = $1 AND action = $2 AND window_start > $3
        ORDER BY window_start DESC LIMIT 1
    `, userID, action, windowStart).Scan(&tokens)

    if err == pgx.ErrNoRows {
        // New bucket — start with 60 tokens
        tokens = 60
        sqldb.Exec(ctx, `
            INSERT INTO rate_limit_buckets (user_id, action, tokens, window_start)
            VALUES ($1, $2, $3, $4)
        `, userID, action, tokens-1, now)
        return nil
    }

    if tokens <= 0 {
        return errs.B().Code(errs.ResourceExhausted).Msg("rate limit exceeded").Err()
    }

    // Decrement token
    sqldb.Exec(ctx, `
        UPDATE rate_limit_buckets SET tokens = tokens - 1
        WHERE user_id = $1 AND action = $2 AND window_start > $3
    `, userID, action, windowStart)

    return nil
}
```

## Progressive Account Lockout

### Database Schema

```sql
CREATE TABLE IF NOT EXISTS login_attempts (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID NOT NULL REFERENCES users(id),
    attempted_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ip_address     TEXT,
    user_agent     TEXT,
    success        BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_user ON login_attempts(user_id, attempted_at DESC);
```

### Lockout Logic

```sql
-- DB function: record failed login and check lockout
CREATE OR REPLACE FUNCTION auth_record_failed_login(p_user_id UUID)
RETURNS VOID AS $$
DECLARE
    fail_count INT;
BEGIN
    INSERT INTO login_attempts (user_id, attempted_at, success)
    VALUES (p_user_id, NOW(), false);

    -- Count failures in last 30 minutes
    SELECT COUNT(*) INTO fail_count
    FROM login_attempts
    WHERE user_id = p_user_id
      AND attempted_at > NOW() - INTERVAL '30 minutes'
      AND success = false;

    -- Lock account after 5 failures
    IF fail_count >= 5 THEN
        UPDATE users
        SET locked_until = NOW() + INTERVAL '30 minutes'
        WHERE id = p_user_id;
    END IF;
END;
$$ LANGUAGE plpgsql;
```

### Check Lockout Before Login

```go
func (s *Server) checkAccountLockout(ctx context.Context, userID string) error {
    var lockedUntil *time.Time
    err := sqldb.QueryRow(ctx, `
        SELECT locked_until FROM users WHERE id = $1
    `, userID).Scan(&lockedUntil)

    if err != nil {
        return err
    }

    if lockedUntil != nil && time.Now().Before(*lockedUntil) {
        remaining := time.Until(*lockedUntil)
        return errs.B().Code(errs.FailedPrecondition).
            Meta("locked_until", lockedUntil.Format(time.RFC3339)).
            Meta("remaining_seconds", int(remaining.Seconds())).
            Msg("account is temporarily locked").Err()
    }

    return nil
}
```

## WebSocket Rate Limiting

```go
// WSHub config
shared.WSConfig{
    RateLimitPerSec: 50,  // 50 messages per second per client
}

// In readPump — token bucket via ticker
select {
case <-c.rateLimiter.C:
    c.lastActive.Store(time.Now())
    // Process message
default:
    rlog.Warn("Rate limit exceeded, dropping message", "client_id", c.id)
    h.sendError(c, fmt.Errorf("rate limit exceeded"))
    continue
}
```

## SSE Buffer Overflow Protection

```go
// SSEHub config
shared.SSEConfig{
    SendBufferSize:  256,    // Per-client event buffer
    MaxClientsPerHub: 10_000, // Connection limit
}

// In trySend — non-blocking send with drop
func (h *SSEHub) trySend(c *SSEClient, evt SSEEvent) error {
    select {
    case c.sendChan <- evt:
        c.touch()
        return nil
    default:
        h.metrics.DroppedMessages.Add(1)
        return fmt.Errorf("sse: client %q send buffer full", c.ID)
    }
}

// Evict clients with full buffers
if err := h.trySend(c, evt); err != nil {
    toEvict = append(toEvict, c.ID)
}
```

## Monitoring Rate Limits

```go
// SSE metrics
metrics := hub.Metrics()
// {
//   "total_connections": 1234,
//   "active_connections": 890,
//   "total_messages": 56789,
//   "dropped_messages": 12,     // ← buffer overflow indicator
//   "total_heartbeats": 45678,
//   "timeout_evictions": 5      // ← inactive client indicator
// }

// WebSocket client count
count := wsHub.clientCount.Load()
if count > wsHub.config.MaxClients * 9 / 10 {
    rlog.Warn("WebSocket hub near capacity", "active", count, "max", wsHub.config.MaxClients)
}
```

## Rules

1. **Always rate limit auth endpoints** — 60 req/min sliding window
2. **Progressive lockout** — 5 failed logins → 30 min lockout
3. **WebSocket rate limit** — 50 msg/sec per client
4. **SSE buffer protection** — evict slow clients, don't block broadcast
5. **Monitor dropped messages** — indicates buffer overflow or slow clients
6. **Hub capacity limits** — reject new connections when at capacity
7. **Clean up old rate limit buckets** — periodic cleanup of expired windows
8. **Return proper error codes** — `errs.ResourceExhausted` (429) for rate limits
