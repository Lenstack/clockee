---
name: encore-go-endpoints
summary: "Encore endpoint patterns — auth levels, raw endpoints, SSE, request/response flow."
token_hint: full
---

# Golden Template — Encore Endpoints

## Standard CRUD Endpoints

```go
//encore:api auth method=GET path=/services
func (s *Server) GetServices(ctx context.Context, req *dto.GetServicesRequest) (*dto.GetServicesResponse, error) {
    userID := auth.UserID(ctx)
    orgID, err := s.resolveOrg(ctx, userID, req.OrganizationID)
    if err != nil {
        return nil, err
    }

    items, total, err := s.getServices(ctx, orgID, req)
    if err != nil {
        return nil, errs.B().Code(errs.Internal).Cause(err).Msg("failed to get services").Err()
    }

    return &dto.GetServicesResponse{
        Items:   items,
        Total:   total,
        Page:    req.Page,
        Limit:   req.Limit,
        HasMore: int64(req.Page*req.Limit) < total,
    }, nil
}

//encore:api auth method=POST path=/services
func (s *Server) CreateService(ctx context.Context, req *dto.CreateServiceRequest) (*dto.ServiceResponse, error) {
    userID := auth.UserID(ctx)
    orgID, err := s.resolveOrg(ctx, userID, req.OrganizationID)
    if err != nil {
        return nil, err
    }

    if err := shared.Validate(req); err != nil {
        return nil, errs.B().Code(errs.InvalidArgument).Err()
    }

    id := uuid.New().String()
    err = sqldb.Exec(ctx, `
        INSERT INTO services (id, organization_id, name, duration, price, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
    `, id, orgID, req.Name, req.Duration, req.Price)
    if err != nil {
        return nil, errs.B().Code(errs.Internal).Cause(err).Msg("failed to create service").Err()
    }

    return &dto.ServiceResponse{ID: id, Name: req.Name, Duration: req.Duration, Price: req.Price}, nil
}

//encore:api auth method=GET path=/services/:id
func (s *Server) GetService(ctx context.Context, req *dto.GetServiceRequest) (*dto.ServiceResponse, error) {
    userID := auth.UserID(ctx)
    orgID, err := s.resolveOrg(ctx, userID, req.OrganizationID)
    if err != nil {
        return nil, err
    }

    var svc dto.ServiceResponse
    err = sqldb.QueryRow(ctx, `
        SELECT id, name, duration, price, created_at
        FROM services WHERE id = $1 AND organization_id = $2
    `, req.ID, orgID).Scan(&svc.ID, &svc.Name, &svc.Duration, &svc.Price, &svc.CreatedAt)
    if err == pgx.ErrNoRows {
        return nil, errs.B().Code(errs.NotFound).Msg("service not found").Err()
    }
    if err != nil {
        return nil, errs.B().Code(errs.Internal).Cause(err).Msg("failed to get service").Err()
    }
    return &svc, nil
}

//encore:api auth method=PUT path=/services/:id
func (s *Server) UpdateService(ctx context.Context, req *dto.UpdateServiceRequest) (*dto.ServiceResponse, error) {
    // Validate org ownership, validate input, UPDATE with RETURNING
}

//encore:api auth method=DELETE path=/services/:id
func (s *Server) DeleteService(ctx context.Context, req *dto.DeleteServiceRequest) error {
    // Validate org ownership, soft delete: UPDATE SET status='deleted'
}
```

## Raw Endpoint (Webhooks)

```go
//encore:api public raw method=POST path=/stripe/webhook
func (s *Server) StripeWebhook(w http.ResponseWriter, r *http.Request) {
    payload, err := io.ReadAll(r.Body)
    if err != nil {
        http.Error(w, "bad request", http.StatusBadRequest)
        return
    }

    sigHeader := r.Header.Get("Stripe-Signature")
    event, err := webhook.ConstructEvent(payload, sigHeader, webhookSecret)
    if err != nil {
        http.Error(w, "invalid signature", http.StatusBadRequest)
        return
    }

    // Process event
    if err := s.handleStripeEvent(r.Context(), event); err != nil {
        rlog.Error("stripe webhook failed", "error", err, "event", event.Type)
        // Still return 200 — log internally, retry via pub/sub
    }

    w.WriteHeader(http.StatusOK)
}
```

## SSE Endpoint

```go
//encore:api auth raw method=GET path=/sse/notifications
func (s *Server) NotificationStream(w http.ResponseWriter, r *http.Request) {
    userID := auth.UserID(r.Context())
    hub := shared.GetSSEHub()
    hub.ServeStream(w, r, userID, "notifications")
}
```

## Endpoint Rules

1. **Always resolve org from JWT** — never trust client-supplied org ID
2. **Validate input** — `shared.Validate(req)` before any DB operation
3. **Use parameterized queries** — never string concatenation
4. **Return proper error codes** — use `errs` package
5. **Raw endpoints** — handle `http.ResponseWriter` directly, set status codes manually
6. **SSE endpoints** — use `shared.SSEHub`, always `raw`
