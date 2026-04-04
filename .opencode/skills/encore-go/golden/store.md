---
name: encore-go-store
summary: "Database query patterns — single row, list, count, batch, transactions with pgx."
token_hint: full
---

# Golden Template — Database Store Patterns

## Single Row Query

```go
func (s *Server) getService(ctx context.Context, orgID, id string) (*dto.ServiceResponse, error) {
    var svc dto.ServiceResponse
    err := sqldb.QueryRow(ctx, `
        SELECT id, name, description, duration, price, currency, status, created_at
        FROM services
        WHERE id = $1 AND organization_id = $2 AND status != 'deleted'
    `, id, orgID).Scan(&svc.ID, &svc.Name, &svc.Description, &svc.Duration, &svc.Price, &svc.Currency, &svc.Status, &svc.CreatedAt)

    if err == pgx.ErrNoRows {
        return nil, errs.B().Code(errs.NotFound).Msg("service not found").Err()
    }
    if err != nil {
        return nil, errs.B().Code(errs.Internal).Cause(err).Msg("failed to query service").Err()
    }
    return &svc, nil
}
```

## List with Pagination

```go
func (s *Server) listServices(ctx context.Context, orgID string, req *dto.ListServicesRequest) ([]*dto.ServiceResponse, int64, error) {
    query := `
        SELECT id, name, description, duration, price, currency, status, created_at
        FROM services
        WHERE organization_id = $1 AND status != 'deleted'
    `
    args := []any{orgID}
    argCount := 2

    if req.Search != "" {
        query += fmt.Sprintf(" AND name ILIKE $%d", argCount)
        args = append(args, "%"+req.Search+"%")
        argCount++
    }

    query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
    args = append(args, req.Limit, (req.Page-1)*req.Limit)

    rows, err := sqldb.Query(ctx, query, args...)
    if err != nil {
        return nil, 0, errs.B().Code(errs.Internal).Cause(err).Msg("failed to list services").Err()
    }
    defer rows.Close()

    var items []*dto.ServiceResponse
    for rows.Next() {
        var svc dto.ServiceResponse
        if err := rows.Scan(&svc.ID, &svc.Name, &svc.Description, &svc.Duration, &svc.Price, &svc.Currency, &svc.Status, &svc.CreatedAt); err != nil {
            return nil, 0, errs.B().Code(errs.Internal).Cause(err).Msg("failed to scan service").Err()
        }
        items = append(items, &svc)
    }

    // Count
    var total int64
    countQuery := `SELECT COUNT(*) FROM services WHERE organization_id = $1 AND status != 'deleted'`
    if err := sqldb.QueryRow(ctx, countQuery, orgID).Scan(&total); err != nil {
        return nil, 0, errs.B().Code(errs.Internal).Cause(err).Msg("failed to count services").Err()
    }

    return items, total, nil
}
```

## Insert

```go
func (s *Server) createService(ctx context.Context, orgID string, req *dto.CreateServiceRequest) (*dto.ServiceResponse, error) {
    id := uuid.New().String()
    err := sqldb.Exec(ctx, `
        INSERT INTO services (id, organization_id, name, description, duration, price, currency, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', NOW(), NOW())
    `, id, orgID, req.Name, req.Description, req.Duration, req.Price, req.Currency)
    if err != nil {
        return nil, errs.B().Code(errs.Internal).Cause(err).Msg("failed to create service").Err()
    }
    return &dto.ServiceResponse{ID: id, Name: req.Name, Duration: req.Duration, Price: req.Price}, nil
}
```

## Update

```go
func (s *Server) updateService(ctx context.Context, orgID string, req *dto.UpdateServiceRequest) (*dto.ServiceResponse, error) {
    setClauses := []string{}
    args := []any{}
    argCount := 1

    if req.Name != nil {
        setClauses = append(setClauses, fmt.Sprintf("name = $%d", argCount))
        args = append(args, *req.Name)
        argCount++
    }
    if req.Duration != nil {
        setClauses = append(setClauses, fmt.Sprintf("duration = $%d", argCount))
        args = append(args, *req.Duration)
        argCount++
    }

    if len(setClauses) == 0 {
        return nil, errs.B().Code(errs.InvalidArgument).Msg("no fields to update").Err()
    }

    setClauses = append(setClauses, fmt.Sprintf("updated_at = NOW()"))
    args = append(args, req.ID, orgID)

    query := fmt.Sprintf("UPDATE services SET %s WHERE id = $%d AND organization_id = $%d RETURNING id, name, duration, price, currency, status, created_at",
        strings.Join(setClauses, ", "), argCount+1, argCount+2)

    var svc dto.ServiceResponse
    err := sqldb.QueryRow(ctx, query, args...).Scan(&svc.ID, &svc.Name, &svc.Duration, &svc.Price, &svc.Currency, &svc.Status, &svc.CreatedAt)
    if err == pgx.ErrNoRows {
        return nil, errs.B().Code(errs.NotFound).Msg("service not found").Err()
    }
    return &svc, err
}
```

## Transaction

```go
func (s *Server) createServiceWithStaff(ctx context.Context, orgID string, req *dto.CreateServiceWithStaffRequest) error {
    tx, err := sqldb.Begin(ctx)
    if err != nil {
        return errs.B().Code(errs.Internal).Cause(err).Msg("failed to begin tx").Err()
    }
    defer tx.Rollback(ctx)

    // Operation 1
    if _, err := tx.Exec(ctx, `INSERT INTO services ...`, ...); err != nil {
        return errs.B().Code(errs.Internal).Cause(err).Msg("failed to create service").Err()
    }

    // Operation 2
    if _, err := tx.Exec(ctx, `INSERT INTO service_staff ...`, ...); err != nil {
        return errs.B().Code(errs.Internal).Cause(err).Msg("failed to assign staff").Err()
    }

    return tx.Commit(ctx)
}
```

## Store Rules

1. **Always filter by `organization_id`** — every query
2. **Soft deletes** — `WHERE status != 'deleted'`
3. **Parameterized queries** — `$1`, `$2`, etc.
4. **Defer `rows.Close()`** — always
5. **Handle `pgx.ErrNoRows`** — convert to `errs.NotFound`
6. **Dynamic queries** — build with `fmt.Sprintf` for column names, `$N` for values
