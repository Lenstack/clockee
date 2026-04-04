---
name: refactoring
description: "v5 Refactoring skill — safe refactoring patterns for Go + React with test-coverage gate"
summary: "Refactoring rules: green tests first, one semantic change per commit, extract functions >50 lines, extract hooks >80-line components."
token_hint: full
compatibility: opencode
---
# Refactoring Skill (v5)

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
func (s *Service) processOrder(ctx context.Context, req *OrderReq) error {
    if err := s.validateOrder(ctx, req);           err != nil { return err }
    if err := s.reserveStock(ctx, req.Items);      err != nil { return err }
    return s.chargePayment(ctx, req.PaymentMethod, req.Total)
}
```

### Replace magic values with typed constants
```go
type OrderStatus string
const (
    OrderStatusActive   OrderStatus = "active"
    OrderStatusArchived OrderStatus = "archived"
)
```

## React Refactoring Patterns

### Extract custom hook (component > 80 lines with data logic)
```tsx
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
