---
name: testing-strategy
description: TDD strategy, test pyramid, Go and React test patterns
compatibility: opencode
metadata:
  audience: developers
  workflow: testing
  tags: [testing, tdd, go, react, playwright, vitest]
---

# Testing Strategy Skill (v2 – TDD)

## TDD Flow in This System
1. Tester Phase 1: write skeleton tests BEFORE implementation (will not compile)
2. Implementation agent: writes code to satisfy the test contracts
3. Tester Phase 2: executes real tests with bash, must be GREEN

## Test Pyramid
- Unit (logic.go, pure functions): 60%
- Integration (service + DB, Encore test runner): 30%
- E2E (Playwright, critical user journeys only): 10%

## What NEVER to Skip
1. Happy path → expected output
2. Empty/zero input → correct error
3. Auth failure → 401/403
4. Every edge case from the planner list

## Go Table Test (canonical)
```go
func TestCreate(t *testing.T) {
    app := et.NewTestApp(t, &Service{})
    tests := []struct {
        name    string
        req     *CreateReq
        wantErr bool
        errCode errs.ErrCode
    }{
        {"valid",         &CreateReq{Name: "Test"},                      false, 0},
        {"empty name",    &CreateReq{Name: ""},                          true, errs.InvalidArgument},
        {"name too long", &CreateReq{Name: strings.Repeat("x", 101)},   true, errs.InvalidArgument},
    }
    for _, tc := range tests {
        t.Run(tc.name, func(t *testing.T) {
            _, err := app.Call(Create, tc.req)
            if tc.wantErr {
                require.Error(t, err)
                require.Equal(t, tc.errCode, errs.Code(err))
            } else {
                require.NoError(t, err)
            }
        })
    }
}
```

## React Test (canonical)
```tsx
test("shows error when name is empty", async () => {
    const user = userEvent.setup()
    render(<ResourceForm onSuccess={vi.fn()} />)
    await user.click(screen.getByRole("button", { name: /save/i }))
    expect(await screen.findByText(/required/i)).toBeInTheDocument()
})
```

## Anti-patterns
- `time.Sleep` in tests → use context cancellation
- Global state → test-scoped fixtures only
- `t.Skip` permanently → write the test properly or delete it
