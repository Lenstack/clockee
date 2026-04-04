---
name: encore-go-logic
summary: "Business logic patterns — org resolution, validation, event publishing, external service calls."
token_hint: full
---

# Golden Template — Business Logic Patterns

## Organization Resolution (Every Endpoint)

```go
func (s *Server) resolveOrg(ctx context.Context, userID, orgID string) (string, error) {
    if orgID == "" {
        // Get user's default/current org from session
        orgID, err := s.getCurrentUserOrg(ctx, userID)
        if err != nil {
            return "", errs.B().Code(errs.PermissionDenied).Msg("no active organization").Err()
        }
        return orgID, nil
    }

    // Verify user belongs to this org
    var exists bool
    err := sqldb.QueryRow(ctx, `
        SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND status = 'active')
    `, userID, orgID).Scan(&exists)
    if err != nil || !exists {
        return "", errs.B().Code(errs.PermissionDenied).Msg("access denied to organization").Err()
    }
    return orgID, nil
}
```

## Validation Pattern

```go
func (s *Server) CreateService(ctx context.Context, req *dto.CreateServiceRequest) (*dto.ServiceResponse, error) {
    // 1. Resolve org from JWT
    userID := auth.UserID(ctx)
    orgID, err := s.resolveOrg(ctx, userID, req.OrganizationID)
    if err != nil {
        return nil, err
    }

    // 2. Validate input
    if err := shared.Validate(req); err != nil {
        return nil, errs.B().Code(errs.InvalidArgument).Err()
    }

    // 3. Business rules
    if req.Duration > 480 {
        return nil, errs.B().Code(errs.FailedPrecondition).Msg("service duration cannot exceed 8 hours").Err()
    }

    // 4. Execute
    resp, err := s.createService(ctx, orgID, req)
    if err != nil {
        return nil, err
    }

    // 5. Publish event (async)
    EventTopic.Publish(ctx, &events.ServiceEvent{
        BaseEvent:      events.NewBaseEvent("service.created", orgID, userID),
        ServiceID:      resp.ID,
        ServiceName:    resp.Name,
    })

    return resp, nil
}
```

## External Service Call (Stripe Example)

```go
func (s *Server) createCheckoutSession(ctx context.Context, orgID, priceID string) (*dto.CheckoutResponse, error) {
    // 1. Get org's Stripe customer ID
    org, err := s.getOrganization(ctx, orgID)
    if err != nil {
        return nil, err
    }

    // 2. Create Stripe session
    params := &stripe.CheckoutSessionParams{
        Customer:           stripe.String(org.StripeCustomerID),
        Mode:               stripe.String(string(stripe.CheckoutSessionModeSubscription)),
        SuccessURL:         stripe.String(os.Getenv("FRONTEND_URL") + "/subscribe?success=true"),
        CancelURL:          stripe.String(os.Getenv("FRONTEND_URL") + "/subscribe?canceled=true"),
        LineItems: []*stripe.CheckoutSessionLineItemParams{
            {Price: stripe.String(priceID), Quantity: stripe.Int64(1)},
        },
    }

    session, err := session.New(params)
    if err != nil {
        rlog.Error("stripe checkout failed", "org_id", orgID, "error", err)
        return nil, errs.B().Code(errs.Internal).Cause(err).Msg("failed to create checkout session").Err()
    }

    return &dto.CheckoutResponse{URL: session.URL}, nil
}
```

## Pub/Sub Event Publishing

```go
import "encore.app/server/shared/topics"
import "encore.app/server/shared/events"

// Publish to topic
err := topics.MessagingEventTopic.Publish(ctx, &events.MessagingEvent{
    BaseEvent: events.NewBaseEvent("messaging.inbound", orgID, userID),
    Platform:  "whatsapp",
    Message:   "Hello",
})
if err != nil {
    rlog.Error("failed to publish messaging event", "error", err)
    // Don't fail the endpoint — event publishing is best-effort
}
```

## Logic Rules

1. **Always resolve org first** — before any business logic
2. **Validate before executing** — fail fast on bad input
3. **Publish events after success** — don't block on pub/sub
4. **Log external service errors** — with context (org ID, user ID)
5. **Never expose internal IDs** — use UUIDs, never auto-increment
6. **Idempotent operations** — use `EventID` for dedup in pub/sub handlers
