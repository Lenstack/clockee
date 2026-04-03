---
name: api-design
description: REST API design principles for Go/Encore services
compatibility: opencode
metadata:
  audience: backend-developers
  workflow: backend
  tags: [api, rest, design, http, pagination]
---

# API Design Skill (v2)

## URL Conventions
```
GET    /resources           → list (paginated, keyset cursor)
GET    /resources/:id       → single resource
POST   /resources           → create
PUT    /resources/:id       → full replace
PATCH  /resources/:id       → partial update
DELETE /resources/:id       → delete (soft or hard)
POST   /resources/:id/action → non-CRUD verb (e.g. /orders/:id/cancel)
```

## Pagination (ALL list endpoints must paginate)
```go
type ListReq struct {
    Cursor string `json:"cursor"` // opaque keyset cursor
    Limit  int    `json:"limit"`  // default 20, max 100, enforced server-side
}
type ListResp[T any] struct {
    Items      []T    `json:"items"`
    NextCursor string `json:"next_cursor,omitempty"`
    HasMore    bool   `json:"has_more"`
}
```
Never use OFFSET pagination — it is O(N) at the DB level for large offsets.

## Error Contract
Encore generates this automatically from errs package:
```json
{"code": "not_found", "message": "resource not found"}
```
Use these codes: `not_found`, `invalid_argument`, `already_exists`, `permission_denied`, `internal`, `unauthenticated`

## Idempotency Keys (for create endpoints)
```go
type CreateReq struct {
    IdempotencyKey string `json:"idempotency_key,omitempty"`
    // ... fields
}
```
Store the key in DB with a UNIQUE constraint. If the same key comes in twice → return the original result.
