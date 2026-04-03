---
name: database-patterns
description: PostgreSQL patterns, migration rules, N+1 prevention, keyset pagination
compatibility: opencode
metadata:
  audience: backend-developers
  workflow: backend
  tags: [postgres, sql, migrations, performance, n+1]
---

# Database Patterns Skill (v2 – Golden Patterns)

## Migration Rules (non-negotiable)
1. NEVER DROP a column — add new, migrate data, mark old as deprecated
2. NEVER RENAME a column — add new name, migrate, deprecate old
3. ALWAYS add index for FK column in same migration
4. ALWAYS use `gen_random_uuid()` for UUID PKs
5. ALWAYS add `created_at` / `updated_at` with `DEFAULT NOW()`

## Standard Table (golden)
```sql
CREATE TABLE <resource>s (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id   UUID        NOT NULL,
    name       TEXT        NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
    status     TEXT        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    metadata   JSONB       NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_<resource>s_owner_id    ON <resource>s(owner_id);
CREATE INDEX idx_<resource>s_created_at  ON <resource>s(created_at DESC);
CREATE INDEX idx_<resource>s_status      ON <resource>s(status) WHERE status = 'active';
```

## N+1 Prevention (golden)
```go
// ❌ N+1 — O(N+1) DB calls
for _, order := range orders {
    order.Items, _ = getItemsByOrderID(ctx, order.ID)
}

// ✅ Batch — O(2) DB calls
ids := lo.Map(orders, func(o *Order, _ int) string { return o.ID })
itemsByOrder, _ := getItemsByOrderIDs(ctx, ids)  // single IN ($1, $2, ...) query
for _, order := range orders { order.Items = itemsByOrder[order.ID] }
```

## Keyset Pagination (golden)
```sql
-- ❌ OFFSET — O(N) scan, slow at page 100
-- SELECT * FROM resources ORDER BY created_at DESC LIMIT 20 OFFSET 2000;

-- ✅ Keyset — O(log N) always
SELECT * FROM resources
WHERE owner_id = $1 AND ($2::timestamptz IS NULL OR created_at < $2)
ORDER BY created_at DESC LIMIT $3;
```

## Transaction Scope Rule
```go
// Keep transactions SHORT. Never call external services inside a transaction.
tx, _ := db.Begin(ctx)
defer tx.Rollback()
// ✅ Only DB writes inside
insertOrder(ctx, tx, order)
reserveStock(ctx, tx, items)
tx.Commit()
// ✅ External calls AFTER commit
sendEmail(ctx, order)  // outside tx — non-blocking
```
