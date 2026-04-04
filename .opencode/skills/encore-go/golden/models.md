---
name: encore-go-models
summary: "Go struct patterns — entities, DTOs, validation tags, DB tags."
token_hint: full
---

# Golden Template — Go Structs (Entities + DTOs)

## Entity Struct (shared/entities/)

Maps to database columns. One file per entity.

```go
package entities

import "time"

type Service struct {
    ID             string    `db:"id"`
    OrganizationID string    `db:"organization_id"`
    Name           string    `db:"name"`
    Description    string    `db:"description"`
    Duration       int       `db:"duration"`
    Price          int       `db:"price"`
    Currency       string    `db:"currency"`
    Status         string    `db:"status"`
    CreatedAt      time.Time `db:"created_at"`
    UpdatedAt      time.Time `db:"updated_at"`
}
```

## Request DTO (shared/dto/)

Client-facing request shape. Includes validation tags.

```go
package dto

type CreateServiceRequest struct {
    OrganizationID string `json:"organization_id" validate:"required,uuid"`
    Name           string `json:"name" validate:"required,min=2,max=100"`
    Description    string `json:"description" validate:"omitempty,max=500"`
    Duration       int    `json:"duration" validate:"required,min=5,max=480"`
    Price          int    `json:"price" validate:"gte=0"`
    Currency       string `json:"currency" validate:"omitempty,iso4217"`
}

type UpdateServiceRequest struct {
    ID             string  `json:"id" validate:"required,uuid"`
    OrganizationID string  `json:"organization_id" validate:"required,uuid"`
    Name           *string `json:"name" validate:"omitempty,min=2,max=100"`
    Description    *string `json:"description" validate:"omitempty,max=500"`
    Duration       *int    `json:"duration" validate:"omitempty,min=5,max=480"`
    Price          *int    `json:"price" validate:"omitempty,gte=0"`
}

type ListServicesRequest struct {
    OrganizationID string `json:"organization_id" validate:"required,uuid"`
    Page           int    `json:"page" query:"page" validate:"min=1"`
    Limit          int    `json:"limit" query:"limit" validate:"min=1,max=100"`
    Search         string `json:"search" query:"search"`
}

type GetServiceRequest struct {
    ID             string `json:"id" validate:"required,uuid"`
    OrganizationID string `json:"organization_id" validate:"required,uuid"`
}
```

## Response DTO (shared/dto/)

Client-facing response shape. No validation tags needed.

```go
package dto

type ServiceResponse struct {
    ID          string    `json:"id"`
    Name        string    `json:"name"`
    Description string    `json:"description"`
    Duration    int       `json:"duration"`
    Price       int       `json:"price"`
    Currency    string    `json:"currency"`
    Status      string    `json:"status"`
    CreatedAt   time.Time `json:"created_at"`
}

type ListServicesResponse struct {
    Items   []*ServiceResponse `json:"items"`
    Total   int64              `json:"total"`
    Page    int                `json:"page"`
    Limit   int                `json:"limit"`
    HasMore bool               `json:"has_more"`
}
```

## Struct Rules

1. **Entity structs** — `db` tags only, in `shared/entities/`
2. **DTOs** — `json` + `validate` tags, in `shared/dto/`
3. **One file per entity/DTO** — named after the entity (e.g., `service.go`)
4. **Pointers for optional update fields** — `*string`, `*int` to distinguish zero from unset
5. **Validation tags** — use `go-playground/validator` syntax
6. **Common validators**: `required`, `email`, `uuid`, `min=N`, `max=N`, `gte=N`, `oneof=a b c`, `omitempty`
