---
name: encore-go-service
description: Structure services with Encore Go.
summary: "Package-as-service pattern, service-to-service calls, when to split, internal helpers."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore Go Service Structure

## Creating a Service

In Encore Go, **each package with an API endpoint is automatically a service**:

```go
package user

import "context"

type User struct {
    ID    string `json:"id"`
    Email string `json:"email"`
    Name  string `json:"name"`
}

//encore:api public method=GET path=/users/:id
func GetUser(ctx context.Context, params *GetUserParams) (*User, error) {
    // This makes "user" a service
}
```

## Minimal Service Structure

```
user/
├── user.go          # API endpoints
├── db.go            # Database (if needed)
└── migrations/      # SQL migrations
    └── 1_create_users.up.sql
```

## Application Patterns

### Single Service (Recommended Start)
```
my-app/
├── encore.app
├── go.mod
├── api.go
├── db.go
└── migrations/
```

### Multi-Service
```
my-app/
├── user/
│   ├── user.go
│   ├── db.go
│   └── migrations/
├── order/
│   ├── order.go
│   ├── db.go
│   └── migrations/
└── notification/
    └── notification.go
```

### Large Application (System-based)
```
my-app/
├── commerce/
│   ├── order/order.go
│   ├── cart/cart.go
│   └── payment/payment.go
├── identity/
│   ├── user/user.go
│   └── auth/auth.go
└── comms/
    ├── email/email.go
    └── push/push.go
```

## Service-to-Service Calls

Just import and call — Encore handles the RPC:

```go
package order

import (
    "context"
    "myapp/user"
)

//encore:api auth method=GET path=/orders/:id
func GetOrderWithUser(ctx context.Context, params *GetOrderParams) (*OrderWithUser, error) {
    order, err := getOrder(ctx, params.ID)
    if err != nil {
        return nil, err
    }
    
    // This becomes an RPC call — Encore handles it
    orderUser, err := user.GetUser(ctx, &user.GetUserParams{ID: order.UserID})
    if err != nil {
        return nil, err
    }
    
    return &OrderWithUser{Order: order, User: orderUser}, nil
}
```

## When to Split Services

| Signal | Action |
|--------|--------|
| Different scaling needs | Split |
| Different deployment cycles | Split |
| Clear domain boundaries | Split |
| Shared database tables | Keep together |
| Tightly coupled logic | Keep together |
| Just organizing code | Use sub-packages, not services |

## Internal Helpers (Non-Service Packages)

```
my-app/
├── user/user.go       # Service (has API)
├── order/order.go     # Service (has API)
└── internal/
    ├── util/util.go   # Not a service (no API)
    └── validation/validate.go
```

## Guidelines

- A package becomes a service when it has `//encore:api` endpoints
- Services cannot be nested within other services
- Start with one service, split when there's a clear reason
- Cross-service calls look like regular function calls
- Each service can have its own database
- Don't create services just for code organization
