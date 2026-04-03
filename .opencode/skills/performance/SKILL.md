---
name: performance
description: Performance patterns – Go memory, React bundle, DB query optimisation
compatibility: opencode
metadata:
  audience: developers
  workflow: full-stack
  tags: [performance, go, react, bundle, db]
---

# Performance Skill (v3)

## Go – Pre-allocate
```go
// ❌ Repeated growth
var items []Item
for _, row := range rows { items = append(items, row) }

// ✅ Pre-allocate
items := make([]Item, 0, len(rows))
```

## Go – Context Cancellation in Loops
```go
for _, id := range ids {
    if ctx.Err() != nil { return nil, ctx.Err() }
    process(ctx, id)
}
```

## React – Bundle Budget
| Asset | Hard limit |
|-------|-----------|
| Initial JS | 150 KB gzip |
| Per-route JS | 100 KB gzip |

Dynamic import for heavy components:
```tsx
const Chart = dynamic(() => import("@/components/Chart"), {
    loading: () => <Skeleton className="h-64" />,
    ssr: false,
})
```

## React – Stable References
```tsx
// ❌ New object every render → infinite re-render
// <Component config={{ theme: "dark" }} />

// ✅ Stable
const config = useMemo(() => ({ theme: "dark" }), [])
<Component config={config} />
```
