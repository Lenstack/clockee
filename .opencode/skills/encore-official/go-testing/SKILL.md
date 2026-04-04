---
name: encore-go-testing
description: Test APIs and services with Encore Go.
summary: "encore test, table-driven tests, database isolation, pub/sub testing, mocking, service isolation."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Testing Encore Go Applications

## Run Tests

```bash
encore test ./...          # All tests
encore test ./user/...     # Specific package
encore test -v ./...       # Verbose output
```

Using `encore test` instead of `go test` is recommended because it:
- Sets up test databases automatically
- Provides isolated infrastructure per test
- Handles service dependencies

## Test an API Endpoint

```go
package hello

import (
    "context"
    "testing"
)

func TestHello(t *testing.T) {
    ctx := context.Background()
    resp, err := Hello(ctx)
    if err != nil {
        t.Fatalf("unexpected error: %v", err)
    }
    if resp.Message != "Hello, World!" {
        t.Errorf("expected 'Hello, World!', got '%s'", resp.Message)
    }
}
```

## Test Database Operations

```go
package user

import (
    "context"
    "testing"
    "encore.dev/storage/sqldb"
)

func TestCreateUser(t *testing.T) {
    ctx := context.Background()
    
    // Clean up
    _, _ = sqldb.Exec(ctx, db, "DELETE FROM users")
    
    created, err := CreateUser(ctx, &CreateUserParams{
        Email: "test@example.com",
        Name:  "Test User",
    })
    if err != nil {
        t.Fatalf("failed to create user: %v", err)
    }
    
    retrieved, err := GetUser(ctx, &GetUserParams{ID: created.ID})
    if err != nil {
        t.Fatalf("failed to get user: %v", err)
    }
    
    if retrieved.Email != "test@example.com" {
        t.Errorf("expected email 'test@example.com', got '%s'", retrieved.Email)
    }
}
```

## Test Error Cases

```go
import (
    "errors"
    "encore.dev/beta/errs"
)

func TestGetUser_NotFound(t *testing.T) {
    ctx := context.Background()
    _, err := GetUser(ctx, &GetUserParams{ID: "nonexistent"})
    if err == nil {
        t.Fatal("expected error, got nil")
    }
    
    var e *errs.Error
    if errors.As(err, &e) {
        if e.Code != errs.NotFound {
            t.Errorf("expected NotFound, got %v", e.Code)
        }
    }
}
```

## Test Pub/Sub

```go
func TestPublishOrderCreated(t *testing.T) {
    ctx := context.Background()
    msgID, err := events.OrderCreated.Publish(ctx, &events.OrderCreatedEvent{
        OrderID: "order-123", UserID: "user-456", Total: 9999,
    })
    if err != nil {
        t.Fatalf("failed to publish: %v", err)
    }
    if msgID == "" {
        t.Error("expected message ID, got empty string")
    }
}
```

## Table-Driven Tests

```go
func TestValidateEmail(t *testing.T) {
    tests := []struct {
        name    string
        email   string
        wantErr bool
    }{
        {"valid", "user@example.com", false},
        {"missing @", "userexample.com", true},
        {"empty", "", true},
    }
    
    for _, tt := range tests {
        t.Run(tt.name, func(t *testing.T) {
            err := validateEmail(tt.email)
            if (err != nil) != tt.wantErr {
                t.Errorf("validateEmail(%q) error = %v, wantErr %v", tt.email, err, tt.wantErr)
            }
        })
    }
}
```

## Test Database Isolation

```go
import "encore.dev/et"

func TestWithFreshDatabase(t *testing.T) {
    testDB := et.NewTestDatabase(t, db)
    _, err := testDB.Exec(ctx, "INSERT INTO users (email) VALUES ($1)", "test@example.com")
    if err != nil {
        t.Fatal(err)
    }
}
```

## Service Instance Isolation

```go
import "encore.dev/et"

func TestWithServiceIsolation(t *testing.T) {
    et.EnableServiceInstanceIsolation()
    // This test gets its own service struct instance
}
```

## Mocking Endpoints and Services

```go
import "encore.dev/et"

func TestWithMockedEndpoint(t *testing.T) {
    et.MockEndpoint(products.GetPrice, func(ctx context.Context, p *products.PriceParams) (*products.PriceResponse, error) {
        return &products.PriceResponse{Price: 100}, nil
    })

    et.MockService("products", &mockProductService{})
}
```

## Guidelines

- Use `encore test` for infrastructure setup
- Each test gets isolated database
- Test API endpoints by calling them directly
- Service-to-service calls work normally in tests
- Use table-driven tests for multiple cases
- Don't mock Encore infrastructure — use the real thing
- Mock external dependencies (third-party APIs, email services)
- View test traces at `http://localhost:9400`
