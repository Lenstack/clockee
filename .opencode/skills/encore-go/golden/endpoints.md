# Encore.go — Golden Endpoints Template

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
