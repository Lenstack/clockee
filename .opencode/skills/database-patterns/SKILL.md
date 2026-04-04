---
name: database-patterns
summary: "Index strategies, migration templates, keyset pagination, N+1 prevention, transaction scope for PostgreSQL + Encore."
token_hint: full
compatibility: opencode
---

# Database Patterns — Clockee PostgreSQL + Encore

## Migration Template

```sql
-- 1_<service>.up.sql
BEGIN;

CREATE TABLE IF NOT EXISTS <table_name> (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- domain columns
    name            TEXT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'deleted'))
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_<table>_org ON <table_name>(organization_id);
CREATE INDEX IF NOT EXISTS idx_<table>_created ON <table_name>(created_at DESC);

-- Comments
COMMENT ON TABLE <table_name> IS 'Description of the table';
COMMENT ON COLUMN <table_name>.id IS 'Primary key';
COMMENT ON COLUMN <table_name>.organization_id IS 'Multi-tenant scope';

COMMIT;
```

## Index Strategies

1. **Always index `organization_id`** — every query is org-scoped
2. **Composite indexes for common queries**: `CREATE INDEX idx_<table>_org_status ON <table>(organization_id, status)`
3. **Partial indexes for soft deletes**: `CREATE INDEX idx_<table>_active ON <table>(organization_id) WHERE status = 'active'`
4. **GIN indexes for JSONB**: `CREATE INDEX idx_<table>_metadata ON <table> USING GIN(metadata)`
5. **GiST indexes for time ranges**: Used in scheduling for availability overlap detection

## Query Patterns (pgx)

```go
// Single row
var svc entities.Service
err := sqldb.QueryRow(ctx, `
    SELECT id, organization_id, name, duration, price, created_at
    FROM services WHERE id = $1 AND organization_id = $2
`, id, orgID).Scan(&svc.ID, &svc.OrganizationID, &svc.Name, &svc.Duration, &svc.Price, &svc.CreatedAt)
if err == pgx.ErrNoRows {
    return nil, errs.B().Code(errs.NotFound).Msg("service not found").Err()
}

// List with pagination
rows, err := sqldb.Query(ctx, `
    SELECT id, name, duration, price, created_at
    FROM services
    WHERE organization_id = $1
    ORDER BY created_at DESC
    LIMIT $2 OFFSET $3
`, orgID, req.Limit, (req.Page-1)*req.Limit)

// Count for pagination
var total int64
err = sqldb.QueryRow(ctx, `SELECT COUNT(*) FROM services WHERE organization_id = $1`, orgID).Scan(&total)
```

## N+1 Prevention

1. **Use JOINs** instead of separate queries for related data
2. **Use `IN` clauses** for batch lookups: `WHERE id = ANY($1::uuid[])`
3. **Use CTEs** for complex queries with multiple steps
4. **Never loop-query** — collect IDs, batch query, map results

## Transaction Patterns

```go
tx, err := sqldb.Begin(ctx)
if err != nil {
    return nil, errs.B().Code(errs.Internal).Msg("failed to begin transaction").Err()
}
defer tx.Rollback(ctx)

// Multiple operations
_, err = tx.Exec(ctx, `INSERT INTO ...`, ...)
_, err = tx.Exec(ctx, `UPDATE ...`, ...)

return tx.Commit(ctx)
```

## Keyset Pagination (for large datasets)

```sql
-- Instead of OFFSET/LIMIT for large pages
SELECT * FROM messages
WHERE organization_id = $1 AND created_at < $2
ORDER BY created_at DESC
LIMIT $3
```

## Clockee-Specific Patterns

- **Partitioned tables**: `notification_log`, `audit_logs`, `analytics_events`, `webhook_deliveries`, `service_health_snapshots` — partitioned by month
- **Soft deletes**: Use `status = 'deleted'` — never `DELETE` rows in production tables
- **Encrypted columns**: Use `shared.JWEEncrypt()` for OAuth tokens, API keys, TOTP secrets before storing
- **DB functions**: Auth service uses PL/pgSQL functions for `auth_record_failed_login()`, `auth_detect_token_reuse()`, `auth_check_rate_limit()`
