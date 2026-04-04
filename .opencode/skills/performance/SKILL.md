---
name: performance
summary: "Bundle budgets, DB query analysis, goroutine lifecycle, React rendering optimisation."
token_hint: full
compatibility: opencode
---

# Performance — Clockee

## Database Performance

### Index Strategy
- **Always index `organization_id`** — every query is org-scoped
- **Composite indexes** for common filter combinations: `(organization_id, status)`, `(organization_id, created_at DESC)`
- **Partial indexes** for filtered queries: `WHERE status = 'active'`
- **Covering indexes** for frequently queried columns

### Query Optimization
```go
// BAD — N+1 query
for _, svc := range services {
    staff, _ := getStaffForService(ctx, svc.ID) // separate query per service
}

// GOOD — single JOIN query
rows, _ := sqldb.Query(ctx, `
    SELECT s.id, s.name, st.id, st.name
    FROM services s
    LEFT JOIN service_staff ss ON s.id = ss.service_id
    LEFT JOIN staff st ON ss.staff_id = st.id
    WHERE s.organization_id = $1
`, orgID)
```

### Pagination
- **Keyset pagination** for large datasets (messages, audit logs): `WHERE created_at < $1 ORDER BY created_at DESC LIMIT $2`
- **OFFSET/LIMIT** acceptable for small pages (< 1000 rows)
- **Count queries** — run `COUNT(*)` separately, not with the main query

## Go Performance

### Goroutine Lifecycle
```go
// GOOD — bounded goroutine with context cancellation
go func() {
    ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
    defer cancel()
    if err := processAsync(ctx, event); err != nil {
        rlog.Error("async processing failed", "error", err)
    }
}()
```

### Memory
- **Reuse buffers** — use `sync.Pool` for frequently allocated objects
- **Pre-allocate slices** — `make([]T, 0, expectedSize)`
- **Avoid string concatenation in loops** — use `strings.Builder`

## React Performance

### Bundle Budget
| Budget | Limit | Current |
|--------|-------|---------|
| Initial JS | < 200KB gzipped | Check with `npm run build` |
| Initial CSS | < 50KB gzipped | Check with `npm run build` |
| Total bundle | < 500KB gzipped | Check with `npm run build` |

### Rendering Optimization
```typescript
// Memoize expensive computations
const processedData = useMemo(() => expensiveTransform(data), [data]);

// Memoize callbacks
const handleSubmit = useCallback((data: FormData) => {
  mutation.mutate(data);
}, [mutation]);

// Memoize components (only when re-renders are proven expensive)
const ServiceCard = React.memo(({ service }: { service: ServiceResponse }) => {
  return <Item>...</Item>;
});
```

### React Query Optimization
```typescript
// Stale time — avoid unnecessary refetches
useQuery({
  queryKey: ["plans"],
  queryFn: fetchPlans,
  staleTime: 5 * 60 * 1000, // 5 minutes — plans rarely change
});

// Keep previous data while fetching
useQuery({
  queryKey: ["services", search],
  queryFn: fetchServices,
  placeholderData: keepPreviousData,
});
```

### Virtualization
For lists > 100 items, use virtualization:
```typescript
import { useVirtualizer } from "@tanstack/react-virtual";

const virtualizer = useVirtualizer({
  count: items.length,
  getScrollElement: () => scrollRef.current,
  estimateSize: () => 60,
});
```

## Clockee-Specific Performance Notes

- **Messaging table** — high-volume, use keyset pagination, consider partitioning
- **SSE hub** — already optimized with connection pooling and heartbeat batching
- **Stripe webhooks** — process asynchronously via pub/sub, return 200 immediately
- **AI agent calls** — stream responses via SSE, don't block on LLM completion
- **Dashboard metrics** — pre-aggregate in `daily_metrics` table, don't compute on-the-fly
