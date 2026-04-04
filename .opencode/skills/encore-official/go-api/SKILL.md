---
name: encore-go-api
description: Create API endpoints with Encore Go.
summary: "//encore:api annotation, HTTP methods, path/query/header params, raw endpoints, error codes, sensitive data."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore Go API Endpoints

## Basic API Endpoint

```go
package user

import "context"

type GetUserParams struct {
    ID string
}

type User struct {
    ID    string `json:"id"`
    Email string `json:"email"`
    Name  string `json:"name"`
}

//encore:api public method=GET path=/users/:id
func GetUser(ctx context.Context, params *GetUserParams) (*User, error) {
    return &User{ID: params.ID, Email: "user@example.com", Name: "John"}, nil
}
```

## API Annotation Options

| Option | Values | Description |
|--------|--------|-------------|
| `public` | - | Accessible from outside |
| `private` | - | Only callable from other services |
| `auth` | - | Requires authentication |
| `method` | GET, POST, PUT, PATCH, DELETE | HTTP method |
| `path` | string | URL path with `:param` for path params |
| `sensitive` | - | Redacts request/response from traces |

## Request Parameter Sources

### Path Parameters
```go
type GetUserParams struct {
    ID string  // Automatically mapped from :id
}
```

### Query Parameters
```go
type ListUsersParams struct {
    Limit  int `query:"limit"`
    Offset int `query:"offset"`
}
```

### Headers
```go
type WebhookParams struct {
    Signature string `header:"X-Webhook-Signature"`
    Payload   string `json:"payload"`
}
```

### Cookies
```go
import "net/http"

type AuthParams struct {
    SessionCookie *http.Cookie `cookie:"session"`
    CSRFToken     string       `header:"X-CSRF-Token"`
}
```

## Raw Endpoints

```go
//encore:api public raw path=/webhooks/stripe method=POST
func StripeWebhook(w http.ResponseWriter, req *http.Request) {
    sig := req.Header.Get("Stripe-Signature")
    w.WriteHeader(http.StatusOK)
}
```

## Sensitive Data

```go
type LoginParams struct {
    Email    string `json:"email"`
    Password string `json:"password" encore:"sensitive"`
}

// Or mark entire endpoint
//encore:api public sensitive method=POST path=/auth/login
```

## Custom HTTP Status Codes

```go
type CreateResponse struct {
    ID     string `json:"id"`
    Status int    `encore:"httpstatus"`
}

// Returns HTTP 201 Created
return &CreateResponse{ID: item.ID, Status: 201}, nil
```

## Error Handling

```go
import "encore.dev/beta/errs"

return nil, &errs.Error{
    Code:    errs.NotFound,
    Message: "user not found",
}
```

| Code | HTTP Status | Usage |
|------|-------------|-------|
| `errs.NotFound` | 404 | Resource doesn't exist |
| `errs.InvalidArgument` | 400 | Bad input |
| `errs.Unauthenticated` | 401 | Missing/invalid auth |
| `errs.PermissionDenied` | 403 | Not allowed |
| `errs.AlreadyExists` | 409 | Duplicate resource |

## Guidelines

- Request params: pointer to struct or omitted
- Response: pointer to struct (or omit for no body)
- Always return `error` as last return value
- Path parameters auto-mapped to struct fields by name
