---
name: api-design
summary: "API contract principles: RESTful naming, versioning, error shapes, pagination standards for Encore Go services."
token_hint: full
compatibility: opencode
---

# API Design — Clockee Encore Go

## Encore API Declaration Rules

1. **Auth levels**: Use `//encore:api public` for webhooks/OAuth callbacks, `//encore:api auth` for user endpoints, `//encore:api private` for service-to-service only.
2. **Naming**: Use PascalCase for function names, kebab-case for URL paths. Encore auto-maps `GetUser` → `GET /users/:id`.
3. **HTTP methods**: Encore infers from function name prefix — `Get`/`List` → GET, `Create` → POST, `Update`/`Patch` → PUT/PATCH, `Delete` → DELETE.
4. **Raw endpoints**: Use `//encore:api public raw` for webhooks (Stripe, WhatsApp, etc.) where you need full `http.ResponseWriter` access.

## Request/Response Patterns

```go
// Request DTO — always in shared/dto/
type CreateServiceRequest struct {
    OrganizationID string `json:"organization_id" validate:"required,uuid"`
    Name           string `json:"name" validate:"required,min=2,max=100"`
    Duration       int    `json:"duration" validate:"required,min=5,max=480"`
    Price          int    `json:"price" validate:"gte=0"`
}

// Response DTO — always in shared/dto/
type ServiceResponse struct {
    ID             string    `json:"id"`
    Name           string    `json:"name"`
    Duration       int       `json:"duration"`
    Price          int       `json:"price"`
    CreatedAt      time.Time `json:"created_at"`
}
```

## Pagination Standard

All list endpoints use `shared.PageRequest` / `shared.PageResponse`:

```go
type ListServicesRequest struct {
    Page  int    `json:"page" query:"page"`
    Limit int    `json:"limit" query:"limit"`
    Search string `json:"search" query:"search"`
}

// Response wraps items in PageResponse
type ListServicesResponse struct {
    Items      []*ServiceResponse `json:"items"`
    Total      int64              `json:"total"`
    Page       int                `json:"page"`
    Limit      int                `json:"limit"`
    HasMore    bool               `json:"has_more"`
}
```

## Error Shape

Use Encore's `errs` package — never return raw errors:

```go
import "encore.dev/beta/errs"

// Not found
return nil, errs.B().Code(errs.NotFound).Msg("service not found").Err()

// Validation
return nil, errs.B().Code(errs.InvalidArgument).Msg("duration must be between 5 and 480").Err()

// Permission denied
return nil, errs.B().Code(errs.PermissionDenied).Msg("owner role required").Err()

// Internal
return nil, errs.B().Code(errs.Internal).Msg("failed to create service").Err()
```

## Versioning Strategy

- No URL versioning (`/v1/...`) — Encore handles backward compatibility via function signatures
- Breaking changes: create new endpoint, deprecate old, migrate clients, remove old
- Non-breaking: add optional fields, add new endpoints

## Clockee-Specific Conventions

- All org-scoped endpoints include `organization_id` in request DTO
- Auth middleware injects `UserID` from JWT — never trust client-supplied user IDs
- Webhook endpoints are `raw` and validate signatures before processing
- SSE endpoints use `shared.SSEHub` — see `notifications/server.go` for pattern
