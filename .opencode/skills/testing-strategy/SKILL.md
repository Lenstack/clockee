---
name: testing-strategy
description: Testing philosophy and patterns for Go + React
compatibility: opencode
metadata:
  audience: developers
  workflow: testing
  tags: [testing, go, react, playwright, vitest]
---

# Testing Strategy Skill

## Test Pyramid (target ratios)
- Unit tests (logic.go, pure functions): 60%
- Integration tests (service + DB): 30%
- E2E tests (critical user journeys): 10%

## What NOT to test
- Third-party library internals
- Generated code
- Trivial getters/setters

## What ALWAYS to test
- Business logic with conditional branches
- Error paths (not just happy path)
- Boundary values (empty, max, min, null)
- Any function that took more than 30 min to write (probably complex)

## Test Naming (Go)
```go
// Pattern: Test<Function>_<Scenario>_<ExpectedOutcome>
func TestCreateProduct_EmptyName_ReturnsInvalidArgument(t *testing.T) {}
func TestCreateProduct_ValidInput_ReturnsProduct(t *testing.T) {}
```

## Test Naming (React)
```tsx
// Pattern: describes what the user sees/does
test("shows error message when form submitted without name", () => {})
test("calls onSuccess after successful form submission", () => {})
```

## Fixture Pattern (Go)
```go
func newTestProduct(overrides ...func(*Product)) *Product {
    p := &Product{ID: "test-id", Name: "Test Product", Price: 9.99}
    for _, o := range overrides { o(p) }
    return p
}
// Usage: p := newTestProduct(func(p *Product) { p.Price = 0 })
```

