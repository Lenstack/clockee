---
name: refactoring
description: "v4 Refactoring skill — safe refactoring patterns for Go + React with test coverage gate"
compatibility: opencode
---
# Refactoring Skill (v4)

## Rule 1: Tests Must Be Green Before Refactoring
Never refactor code with failing tests. Get to GREEN first, then refactor.
```bash
encore test ./... && npm run test   # must be 0 failures before proceeding
```

## Rule 2: Refactor in Small Steps
One semantic change per commit. Never mix refactoring with feature work.

## Go Refactoring Patterns

### Extract function (when a function > 50 lines)
```go
// Before: 80-line function with comment blocks
// After: 80 → 3 × 25-line functions

func (s *Service) processOrder(ctx context.Context, req *OrderReq) error {
    // 1. validate
    if err := s.validateOrder(ctx, req); err != nil { return err }
    // 2. reserve stock
    if err := s.reserveStock(ctx, req.Items); err != nil { return err }
    // 3. charge payment
    return s.chargePayment(ctx, req.PaymentMethod, req.Total)
}
```

### Replace magic values with typed constants
```go
// Before
if status == "active" { ... }
// After
type OrderStatus string
const (
    OrderStatusActive   OrderStatus = "active"
    OrderStatusArchived OrderStatus = "archived"
)
if status == OrderStatusActive { ... }
```

## React Refactoring Patterns

### Extract custom hook (when component > 80 lines with data logic)
```tsx
// Before: 100-line component with fetch + state + handlers
// After: component delegates to hook
function useResourceData(id: string) {
    const { data, isLoading, error } = useQuery({ queryKey: ['resource', id], ... })
    const mutate = useMutation(...)
    return { data, isLoading, error, mutate }
}
// Component becomes pure presentation: < 40 lines
```

### Split large components
```
LargeComponent (120 lines)
  → ResourceHeader (30 lines)   — static display
  → ResourceForm (50 lines)     — interactive, "use client"
  → ResourceActions (25 lines)  — button group
```

## Refactoring Checklist
- [ ] Tests green before starting
- [ ] One semantic change per step
- [ ] Tests green after each step
- [ ] No functional changes (refactoring ≠ bug fixing)
- [ ] Bundle size not increased (React only)
