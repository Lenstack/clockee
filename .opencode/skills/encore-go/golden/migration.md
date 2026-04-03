# Encore.go — Golden Migration Template

```sql
-- encore/<service>/migrations/001_create_resources.up.sql
CREATE TABLE resources (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id   UUID        NOT NULL,
    name       TEXT        NOT NULL CHECK (length(name) > 0 AND length(name) <= 100),
    status     TEXT        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_resources_owner_id    ON resources(owner_id);
CREATE INDEX idx_resources_created_at  ON resources(created_at DESC);
CREATE INDEX idx_resources_status      ON resources(status) WHERE status = 'active';
```

## Migration Rules (non-negotiable)
1. NEVER DROP a column — add new, migrate data, mark old as deprecated
2. NEVER RENAME a column — add new name, migrate, deprecate old
3. ALWAYS add index for FK column in same migration
4. ALWAYS use `gen_random_uuid()` for UUID PKs
5. ALWAYS add `created_at` / `updated_at` with `DEFAULT NOW()`
