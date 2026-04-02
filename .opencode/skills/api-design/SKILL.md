---
name: api-design
description: REST API design principles for Go/Encore services
compatibility: opencode
metadata:
  audience: backend-developers
  workflow: backend
  tags: [api, rest, design, http]
---

# API Design Skill

## URL Conventions
```
GET    /resources           → list (paginated)
GET    /resources/:id       → get one
POST   /resources           → create
PUT    /resources/:id       → replace (full update)
PATCH  /resources/:id       → partial update
DELETE /resources/:id       → delete
POST   /resources/:id/action → non-CRUD action (e.g., /orders/:id/cancel)
```

## Pagination (all list endpoints must paginate)
```go
type ListRequest struct {
    Limit  int    `json:"limit"`   // default 20, max 100
    Cursor string `json:"cursor"`  // opaque cursor for keyset pagination
}
type ListResponse[T any] struct {
    Items      []T    `json:"items"`
    NextCursor string `json:"next_cursor,omitempty"`
    HasMore    bool   `json:"has_more"`
}
```

## Versioning
- No URL versioning (/v1/) for Encore APIs (use Encore-native breaking change management)
- Use field additions (backward compat) before field changes (breaking)
- Deprecate fields with `json:"old_field,omitempty"` and document in OpenAPI

## Error Response Shape
Encore generates this automatically from errs package:
```json
{
  "code": "not_found",
  "message": "product not found",
  "details": {}
}
```

## Idempotency
POST endpoints that create resources should support idempotency keys:
```go
type CreateRequest struct {
    IdempotencyKey string `json:"idempotency_key,omitempty"`
    // ... other fields
}
```

