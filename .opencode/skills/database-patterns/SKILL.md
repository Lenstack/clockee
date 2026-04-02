---
name: database-patterns
description: PostgreSQL patterns, migration conventions, query optimisation
compatibility: opencode
metadata:
  audience: backend-developers
  workflow: backend
  tags: [postgres, sql, migrations, performance]
---

# Database Patterns Skill

## Migration Rules (non-negotiable)
1. NEVER drop a column – add nullable new column, migrate data, deprecate old
2. NEVER rename a column – add new name, migrate, remove old
3. ALWAYS add indexes for FK columns in same migration as FK constraint
4. ALWAYS use gen_random_uuid() for UUID PKs (not uuid_generate_v4)
5. ALWAYS add created_at/updated_at to every table

## Standard Table Template
```sql
CREATE TABLE items (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       TEXT        NOT NULL,
    status     TEXT        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    metadata   JSONB       NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_items_user_id    ON items(user_id);
CREATE INDEX idx_items_status     ON items(status) WHERE status = 'active';
CREATE INDEX idx_items_created_at ON items(created_at DESC);
```

## N+1 Query Prevention
```go
// ❌ N+1: fetches 1 + N queries
for _, order := range orders {
    order.Items, _ = s.getItemsByOrderID(ctx, order.ID)
}

// ✅ Batch: fetches 2 queries total
orderIDs := lo.Map(orders, func(o *Order, _ int) string { return o.ID })
itemsByOrder, _ := s.getItemsByOrderIDs(ctx, orderIDs)
for _, order := range orders {
    order.Items = itemsByOrder[order.ID]
}
```

## Keyset Pagination (use instead of OFFSET)
```sql
-- ❌ Slow at scale
SELECT * FROM items ORDER BY created_at DESC LIMIT 20 OFFSET 1000;

-- ✅ Fast at any scale
SELECT * FROM items
WHERE created_at < $1  -- cursor (last seen created_at)
ORDER BY created_at DESC
LIMIT 20;
```

## Transactions – Scope Discipline
```go
// Keep transactions short. Never call external services inside a transaction.
tx, _ := db.Begin(ctx)
defer tx.Rollback()

// ✅ Only DB operations inside the transaction
if err := insertOrder(ctx, tx, order); err != nil { return nil, err }
if err := reserveInventory(ctx, tx, order.Items); err != nil { return nil, err }

tx.Commit()

// ✅ External calls AFTER transaction committed
sendConfirmationEmail(ctx, order)  // outside tx
```

