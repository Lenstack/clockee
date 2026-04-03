# Encore.go — Golden Store Template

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
