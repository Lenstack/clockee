---
name: encore-go
description: Encore.go production patterns with complete golden service template
compatibility: opencode
metadata:
  audience: backend-developers
  workflow: backend
  tags: [go, encore, backend, api, database, golden-template]
---

# Encore.go Production Skill (v2 – Golden Templates)

## Philosophy
Encore is a backend framework where infrastructure is declared as Go code.
Every resource — databases, Pub/Sub topics, secrets — is declared in Go, not config files.

## ⑦ Golden Service Template (copy this entire structure)

```
encore/<service>/
  service.go
  endpoints.go
  store.go
  logic.go
  models.go
  service_test.go
  migrations/
    001_create_<resources>.up.sql
```

### service.go (golden)
```go
package <service>

import "encore.dev/storage/sqldb"

//encore:service
type Service struct {
    db *sqldb.Database
}

var db = sqldb.NewDatabase("<service>", sqldb.DatabaseConfig{
    Migrations: "./migrations",
})

func initService() (*Service, error) {
    return &Service{db: db}, nil
}
```

### models.go (golden)
```go
package <service>

import "time"

type Resource struct {
    ID        string    `json:"id"`
    OwnerID   string    `json:"owner_id"`
    Name      string    `json:"name"`
    Status    string    `json:"status"`
    CreatedAt time.Time `json:"created_at"`
    UpdatedAt time.Time `json:"updated_at"`
}

type CreateResourceReq struct {
    Name string `json:"name"`
}

type UpdateResourceReq struct {
    Name string `json:"name"`
}

type ListResourcesResp struct {
    Items      []*Resource `json:"items"`
    NextCursor string      `json:"next_cursor,omitempty"`
    HasMore    bool        `json:"has_more"`
}
```

### endpoints.go (golden)
```go
package <service>

import (
    "context"
    "encore.dev/beta/auth"
    "encore.dev/beta/errs"
)

//encore:api auth method=POST path=/resources
func (s *Service) Create(ctx context.Context, req *CreateResourceReq) (*Resource, error) {
    if err := validateCreate(req); err != nil { return nil, err }
    uid := auth.UserID()
    return s.store.insert(ctx, string(uid), req)
}

//encore:api auth method=GET path=/resources/:id
func (s *Service) Get(ctx context.Context, id string) (*Resource, error) {
    uid := auth.UserID()
    r, err := s.store.findByID(ctx, id)
    if err != nil { return nil, err }
    if r.OwnerID != string(uid) {
        return nil, errs.B().Code(errs.PermissionDenied).Err()
    }
    return r, nil
}

//encore:api auth method=GET path=/resources
func (s *Service) List(ctx context.Context, req *struct {
    Cursor string `json:"cursor"`
    Limit  int    `json:"limit"`
}) (*ListResourcesResp, error) {
    uid := auth.UserID()
    limit := req.Limit
    if limit <= 0 || limit > 100 { limit = 20 }
    return s.store.listByOwner(ctx, string(uid), req.Cursor, limit)
}
```

### store.go (golden)
```go
package <service>

import (
    "context"
    "database/sql"
    "errors"
    "fmt"
    "encore.dev/beta/errs"
    "encore.dev/storage/sqldb"
    "time"
)

type storeImpl struct{ db *sqldb.Database }

func (st *storeImpl) findByID(ctx context.Context, id string) (*Resource, error) {
    var r Resource
    err := st.db.QueryRow(ctx,
        `SELECT id, owner_id, name, status, created_at, updated_at
         FROM resources WHERE id = $1`, id,
    ).Scan(&r.ID, &r.OwnerID, &r.Name, &r.Status, &r.CreatedAt, &r.UpdatedAt)
    if errors.Is(err, sql.ErrNoRows) {
        return nil, errs.B().Code(errs.NotFound).Msg("resource not found").Err()
    }
    return &r, err
}

func (st *storeImpl) insert(ctx context.Context, ownerID string, req *CreateResourceReq) (*Resource, error) {
    var r Resource
    err := st.db.QueryRow(ctx,
        `INSERT INTO resources (owner_id, name, status)
         VALUES ($1, $2, 'active')
         RETURNING id, owner_id, name, status, created_at, updated_at`,
        ownerID, req.Name,
    ).Scan(&r.ID, &r.OwnerID, &r.Name, &r.Status, &r.CreatedAt, &r.UpdatedAt)
    if err != nil { return nil, errs.B().Code(errs.Internal).Cause(err).Err() }
    return &r, nil
}

func (st *storeImpl) listByOwner(ctx context.Context, ownerID, cursor string, limit int) (*ListResourcesResp, error) {
    q := `SELECT id, owner_id, name, status, created_at, updated_at
          FROM resources WHERE owner_id = $1`
    args := []any{ownerID}
    if cursor != "" {
        q += ` AND created_at < $2`
        args = append(args, cursor)
    }
    q += ` ORDER BY created_at DESC LIMIT $` + fmt.Sprintf("%d", len(args)+1)
    args = append(args, limit+1)

    rows, err := st.db.Query(ctx, q, args...)
    if err != nil { return nil, err }
    defer rows.Close()

    var items []*Resource
    for rows.Next() {
        var r Resource
        if err := rows.Scan(&r.ID, &r.OwnerID, &r.Name, &r.Status, &r.CreatedAt, &r.UpdatedAt); err != nil {
            return nil, err
        }
        items = append(items, &r)
    }

    resp := &ListResourcesResp{Items: items}
    if len(items) > limit {
        resp.Items = items[:limit]
        resp.NextCursor = items[limit-1].CreatedAt.Format(time.RFC3339Nano)
        resp.HasMore = true
    }
    return resp, nil
}
```

### logic.go (golden)
```go
package <service>

import "encore.dev/beta/errs"

func validateCreate(req *CreateResourceReq) error {
    if len(req.Name) == 0 { return errs.B().Code(errs.InvalidArgument).Msg("name is required").Err() }
    if len(req.Name) > 100 { return errs.B().Code(errs.InvalidArgument).Msg("name exceeds 100 chars").Err() }
    return nil
}
```

### service_test.go (golden)
```go
package <service>_test

import (
    "<module>/encore/<service>"
    "encore.dev/et"
    "github.com/stretchr/testify/require"
    "strings"
    "testing"
)

func TestCreate_ValidInput(t *testing.T) {
    app := et.NewTestApp(t, &<service>.Service{})
    tests := []struct {
        name    string
        req     *<service>.CreateResourceReq
        wantErr bool
    }{
        {"valid",         &<service>.CreateResourceReq{Name: "Test"},                             false},
        {"empty name",    &<service>.CreateResourceReq{Name: ""},                                 true},
        {"name too long", &<service>.CreateResourceReq{Name: strings.Repeat("x", 101)},          true},
    }
    for _, tc := range tests {
        t.Run(tc.name, func(t *testing.T) {
            _, err := app.Call(<service>.Create, tc.req)
            if tc.wantErr { require.Error(t, err) } else { require.NoError(t, err) }
        })
    }
}
```

### migrations/001_create_resources.up.sql (golden)
```sql
CREATE TABLE resources (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id   UUID        NOT NULL,
    name       TEXT        NOT NULL CHECK (length(name) > 0 AND length(name) <= 100),
    status     TEXT        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_resources_owner_id    ON resources(owner_id);
CREATE INDEX idx_resources_created_at  ON resources(created_at DESC);
CREATE INDEX idx_resources_status      ON resources(status) WHERE status = 'active';
```

## Learned in Production
(Auto-updated by Reflector and Dreamer agents)
