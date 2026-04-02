---
name: performance
description: Performance patterns for Go backend and React frontend
compatibility: opencode
metadata:
  audience: developers
  workflow: full-stack
  tags: [performance, go, react, optimisation]
---

# Performance Skill

## Go – Common Patterns

### Pre-allocate slices
```go
// ❌ Repeated allocations
var items []Item
for _, row := range rows { items = append(items, row) }

// ✅ Pre-allocate
items := make([]Item, 0, len(rows))
for _, row := range rows { items = append(items, row) }
```

### Avoid JSON in hot paths
```go
// Cache marshalled bytes for read-heavy static data
var cachedJSON []byte
var cacheOnce sync.Once
func getStaticData() []byte {
    cacheOnce.Do(func() { cachedJSON, _ = json.Marshal(staticData) })
    return cachedJSON
}
```

### Context cancellation
```go
// Always respect context cancellation in loops
for _, id := range ids {
    select {
    case <-ctx.Done():
        return nil, ctx.Err()
    default:
    }
    // ... process id
}
```

## React – Bundle Optimisation

### Dynamic imports for heavy components
```tsx
import dynamic from "next/dynamic"
const HeavyChart = dynamic(() => import("@/components/HeavyChart"), {
    loading: () => <Skeleton className="h-64" />,
    ssr: false,
})
```

### Stable references to prevent re-renders
```tsx
// ❌ New object on every render
<Component config={{ theme: "dark" }} />  // triggers re-render every time

// ✅ Stable reference
const config = useMemo(() => ({ theme: "dark" }), [])
<Component config={config} />
```

### Image optimisation
```tsx
// Always use next/image – never raw <img>
import Image from "next/image"
<Image src={url} alt={description} width={400} height={300} />
```

