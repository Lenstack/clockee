---
name: encore-go-tests
summary: "Table-driven test patterns for Encore services — setup, assertions, error checking."
token_hint: full
---

# Golden Template — Go Tests for Encore

## Table-Driven Test Pattern

```go
package scheduling

import (
    "context"
    "testing"

    "encore.dev/beta/errs"
    "github.com/stretchr/testify/assert"
    "github.com/stretchr/testify/require"

    "encore.app/server/shared/dto"
)

func TestCreateService(t *testing.T) {
    server := &Server{}

    tests := []struct {
        name    string
        req     *dto.CreateServiceRequest
        wantErr errs.Code
        check   func(t *testing.T, resp *dto.ServiceResponse)
    }{
        {
            name: "valid request creates service",
            req: &dto.CreateServiceRequest{
                OrganizationID: "test-org-id",
                Name:           "Haircut",
                Duration:       30,
                Price:          5000,
            },
            wantErr: 0,
            check: func(t *testing.T, resp *dto.ServiceResponse) {
                assert.Equal(t, "Haircut", resp.Name)
                assert.Equal(t, 30, resp.Duration)
                assert.Equal(t, 5000, resp.Price)
                assert.NotEmpty(t, resp.ID)
            },
        },
        {
            name: "missing name returns validation error",
            req: &dto.CreateServiceRequest{
                OrganizationID: "test-org-id",
                Duration:       30,
            },
            wantErr: errs.InvalidArgument,
        },
        {
            name: "duration too short returns error",
            req: &dto.CreateServiceRequest{
                OrganizationID: "test-org-id",
                Name:           "Haircut",
                Duration:       2,
            },
            wantErr: errs.InvalidArgument,
        },
        {
            name: "negative price returns error",
            req: &dto.CreateServiceRequest{
                OrganizationID: "test-org-id",
                Name:           "Haircut",
                Duration:       30,
                Price:          -100,
            },
            wantErr: errs.InvalidArgument,
        },
    }

    for _, tt := range tests {
        t.Run(tt.name, func(t *testing.T) {
            ctx := context.Background()
            resp, err := server.CreateService(ctx, tt.req)

            if tt.wantErr != 0 {
                require.Error(t, err)
                assert.Equal(t, tt.wantErr, errs.Code(err))
                return
            }

            require.NoError(t, err)
            require.NotNil(t, resp)
            if tt.check != nil {
                tt.check(t, resp)
            }
        })
    }
}
```

## Test Helper Pattern

```go
// testOrg creates a test organization for use in tests
func testOrg(t *testing.T) string {
    t.Helper()
    orgID := uuid.New().String()
    _, err := orgServer.CreateOrganization(context.Background(), &dto.CreateOrganizationRequest{
        Name: "Test Org",
        Slug: "test-org-" + orgID[:8],
    })
    require.NoError(t, err)
    return orgID
}

// testService creates a test service for use in tests
func testService(t *testing.T, orgID string) string {
    t.Helper()
    resp, err := server.CreateService(context.Background(), &dto.CreateServiceRequest{
        OrganizationID: orgID,
        Name:           "Test Service",
        Duration:       30,
        Price:          1000,
    })
    require.NoError(t, err)
    return resp.ID
}
```

## Test Commands

```bash
# Run all tests
encore test ./...

# Run specific service
encore test ./server/scheduling/...

# Run with coverage
encore test -cover ./server/scheduling/...

# Run single test
encore test ./server/scheduling/... -run TestCreateService

# Run with verbose output
encore test -v ./server/scheduling/...
```

## Test Rules

1. **Table-driven tests** — always use `[]struct{}` pattern
2. **Test helpers** — use `t.Helper()` for setup functions
3. **Assert error codes** — `errs.Code(err)` not string matching
4. **Use `require` for fatal assertions** — stops test on failure
5. **Use `assert` for non-fatal checks** — continues test
6. **Test both success and error paths** — minimum 3 cases per endpoint
7. **No `fmt.Println` in tests** — use `t.Log()` if needed
