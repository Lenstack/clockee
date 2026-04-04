---
name: testing-strategy
summary: "TDD workflow, table-driven tests in Go, React Testing Library patterns, coverage targets for Clockee."
token_hint: full
compatibility: opencode
---

# Testing Strategy — Clockee

## TDD Workflow (Mandatory)

1. **Write failing test first** — define the expected behavior before implementation
2. **Run test to confirm RED** — `encore test ./...` for Go, `npm run test` for React
3. **Implement minimum code to pass** — no over-engineering
4. **Refactor with green tests** — clean up code while tests stay green
5. **Commit with test + implementation together**

## Go Testing (Encore)

### Table-Driven Tests

```go
func TestCreateService(t *testing.T) {
    tests := []struct {
        name    string
        req     *dto.CreateServiceRequest
        wantErr errs.Code
    }{
        {
            name:    "valid request creates service",
            req:     &dto.CreateServiceRequest{Name: "Haircut", Duration: 30, Price: 5000},
            wantErr: 0,
        },
        {
            name:    "missing name returns error",
            req:     &dto.CreateServiceRequest{Duration: 30},
            wantErr: errs.InvalidArgument,
        },
        {
            name:    "duration too short returns error",
            req:     &dto.CreateServiceRequest{Name: "Haircut", Duration: 2},
            wantErr: errs.InvalidArgument,
        },
    }

    for _, tt := range tests {
        t.Run(tt.name, func(t *testing.T) {
            ctx := context.Background()
            resp, err := testServer.CreateService(ctx, tt.req)
            if tt.wantErr != 0 {
                assert.Equal(t, tt.wantErr, errs.Code(err))
                return
            }
            assert.NoError(t, err)
            assert.Equal(t, tt.req.Name, resp.Name)
        })
    }
}
```

### Encore Test Commands

```bash
# Run all tests
encore test ./...

# Run specific service tests
encore test ./server/scheduling/...

# Run with coverage
encore test -cover ./...

# Run single test
encore test ./server/authentication/... -run TestSignIn
```

### Test Setup Pattern

```go
var testServer *Server

func TestMain(m *testing.M) {
    // Encore auto-initializes test databases
    testServer = &Server{}
    os.Exit(m.Run())
}
```

## React Testing

### Component Test Pattern

```typescript
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const createWrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
};

test("displays services list", async () => {
  render(<ServicesPage />, { wrapper: createWrapper() });
  expect(await screen.findByText("Haircut")).toBeInTheDocument();
});
```

### Hook Test Pattern

```typescript
import { renderHook, waitFor } from "@testing-library/react";

test("useGetServices fetches data", async () => {
  const { result } = renderHook(() => useGetServices(), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.items).toHaveLength(3);
});
```

## Coverage Targets

| Layer | Target | Command |
|-------|--------|---------|
| Go services | 80%+ | `encore test -cover ./...` |
| Go shared utils | 90%+ | `encore test -cover ./server/shared/...` |
| React components | 70%+ | `npm run test -- --coverage` |
| React hooks | 85%+ | `npm run test -- --coverage` |

## Clockee-Specific Testing

- **Auth tests**: Test sign-up, sign-in, refresh, 2FA, lockout, token reuse detection
- **Webhook tests**: Use mock HTTP requests to simulate Stripe/Meta/Telegram webhooks
- **Pub/Sub tests**: Test event publishers and subscribers independently
- **Migration tests**: Verify migrations are additive — no DROP/RENAME in test assertions
- **Integration tests**: Test full flows (sign-up → create org → create service → book appointment)
