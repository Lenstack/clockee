---
name: encore-go-migration
summary: "PostgreSQL migration patterns — CREATE TABLE, indexes, constraints, comments, additive changes."
token_hint: full
---

# Golden Template — Database Migrations

## Initial Migration Template

```sql
-- 1_servicename.up.sql
BEGIN;

-- Core table
CREATE TABLE IF NOT EXISTS services (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    name            TEXT NOT NULL,
    description     TEXT NOT NULL DEFAULT '',
    duration        INT NOT NULL CHECK (duration >= 5 AND duration <= 480),
    price           INT NOT NULL DEFAULT 0 CHECK (price >= 0),
    currency        TEXT NOT NULL DEFAULT 'USD',
    status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'deleted')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_services_org ON services(organization_id);
CREATE INDEX IF NOT EXISTS idx_services_org_status ON services(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_services_created ON services(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_services_org_name ON services(organization_id, name);

-- Comments
COMMENT ON TABLE services IS 'Bookable services offered by an organization';
COMMENT ON COLUMN services.id IS 'Primary key';
COMMENT ON COLUMN services.organization_id IS 'Multi-tenant scope';
COMMENT ON COLUMN services.name IS 'Service display name';
COMMENT ON COLUMN services.duration IS 'Duration in minutes';
COMMENT ON COLUMN services.price IS 'Price in smallest currency unit (cents)';
COMMENT ON COLUMN services.status IS 'Lifecycle status: active, inactive, deleted';

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_services_updated_at
    BEFORE UPDATE ON services
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMIT;
```

## Additive Migration (Subsequent)

```sql
-- 2_add_service_category.up.sql
BEGIN;

-- Add column (additive — safe)
ALTER TABLE services ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES service_categories(id);

-- Add index for new column
CREATE INDEX IF NOT EXISTS idx_services_category ON services(category_id) WHERE category_id IS NOT NULL;

-- Add comment
COMMENT ON COLUMN services.category_id IS 'Optional service category for grouping';

COMMIT;
```

## Partitioned Table

```sql
-- For high-volume append-only tables
CREATE TABLE notification_log (
    id              UUID NOT NULL DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    notification_id UUID NOT NULL,
    channel         TEXT NOT NULL,
    status          TEXT NOT NULL,
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    error_message   TEXT
) PARTITION BY RANGE (sent_at);

-- Monthly partitions
CREATE TABLE notification_log_2026_01 PARTITION OF notification_log
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
```

## Migration Rules

1. **Always wrap in `BEGIN; ... COMMIT;`** — atomic migrations
2. **Use `IF NOT EXISTS`** — idempotent table/index creation
3. **Always add indexes** on `organization_id` and common query patterns
4. **Add comments** to every table and column
5. **Add `created_at` + `updated_at`** to all tables
6. **Use CHECK constraints** for enum-like columns
7. **NEVER use `DROP COLUMN`, `RENAME COLUMN`, `DROP TABLE`** — additive only
8. **Use `UUID` primary keys** — `gen_random_uuid()`
9. **Price in smallest unit** — cents, not dollars
10. **Soft deletes** — `status` column, never `DELETE`
