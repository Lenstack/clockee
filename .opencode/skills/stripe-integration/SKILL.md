---
name: stripe-integration
summary: "Stripe subscription billing, checkout sessions, customer portal, webhook handling, Connect fee splits."
token_hint: full
compatibility: opencode
---

# Stripe Integration — Clockee

## Architecture

- **Service**: `subscriptions/` handles all Stripe operations
- **Webhook**: `POST /stripe/webhook` (public raw endpoint)
- **Plans**: Stored in `plans` + `plan_features` tables, synced with Stripe Product IDs
- **Customers**: Linked via `subscriptions.stripe_customer_id`

## Checkout Session Creation

```go
func (s *Server) CreateCheckoutSession(ctx context.Context, req *dto.CreateCheckoutRequest) (*dto.CheckoutResponse, error) {
    // 1. Get org and Stripe customer ID
    org, err := s.getOrganization(ctx, req.OrganizationID)
    if err != nil {
        return nil, err
    }

    // 2. Create or get Stripe customer
    customerID := org.StripeCustomerID
    if customerID == "" {
        customer, err := customer.New(&stripe.CustomerParams{
            Email: stripe.String(org.Email),
            Name:  stripe.String(org.Name),
        })
        if err != nil {
            return nil, errs.B().Code(errs.Internal).Cause(err).Msg("failed to create Stripe customer").Err()
        }
        customerID = customer.ID
        // Save to DB
    }

    // 3. Create checkout session
    params := &stripe.CheckoutSessionParams{
        Customer:           stripe.String(customerID),
        Mode:               stripe.String(string(stripe.CheckoutSessionModeSubscription)),
        SuccessURL:         stripe.String(os.Getenv("FRONTEND_URL") + "/" + org.Slug + "/subscribe?success=true"),
        CancelURL:          stripe.String(os.Getenv("FRONTEND_URL") + "/" + org.Slug + "/subscribe?canceled=true"),
        LineItems: []*stripe.CheckoutSessionLineItemParams{
            {Price: stripe.String(req.PriceID), Quantity: stripe.Int64(1)},
        },
        Metadata: map[string]string{
            "organization_id": req.OrganizationID,
            "plan_id":         req.PlanID,
        },
    }

    session, err := session.New(params)
    if err != nil {
        return nil, errs.B().Code(errs.Internal).Cause(err).Msg("failed to create checkout session").Err()
    }

    return &dto.CheckoutResponse{URL: session.URL}, nil
}
```

## Customer Portal

```go
func (s *Server) CreateCustomerPortalSession(ctx context.Context, req *dto.PortalRequest) (*dto.PortalResponse, error) {
    org, err := s.getOrganization(ctx, req.OrganizationID)
    if err != nil {
        return nil, err
    }

    params := &stripe.BillingPortalSessionParams{
        Customer:  stripe.String(org.StripeCustomerID),
        ReturnURL: stripe.String(os.Getenv("FRONTEND_URL") + "/" + org.Slug + "/settings/billing"),
    }

    portalSession, err := session.New(params)
    if err != nil {
        return nil, errs.B().Code(errs.Internal).Cause(err).Msg("failed to create portal session").Err()
    }

    return &dto.PortalResponse{URL: portalSession.URL}, nil
}
```

## Webhook Handler

```go
//encore:api public raw method=POST path=/stripe/webhook
func (s *Server) StripeWebhook(w http.ResponseWriter, r *http.Request) {
    payload, err := io.ReadAll(r.Body)
    if err != nil {
        http.Error(w, "bad request", http.StatusBadRequest)
        return
    }

    sigHeader := r.Header.Get("Stripe-Signature")
    endpointSecret := config.Secret("StripeWebhookSecret")
    event, err := webhook.ConstructEvent(payload, sigHeader, endpointSecret)
    if err != nil {
        http.Error(w, "invalid signature", http.StatusBadRequest)
        return
    }

    // Idempotency — check if already processed
    var exists bool
    sqldb.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM subscription_events WHERE stripe_event_id = $1)`, event.ID).Scan(&exists)
    if exists {
        w.WriteHeader(http.StatusOK)
        return
    }

    // Process event
    switch event.Type {
    case "checkout.session.completed":
        s.handleCheckoutCompleted(r.Context(), event)
    case "customer.subscription.created":
        s.handleSubscriptionCreated(r.Context(), event)
    case "customer.subscription.updated":
        s.handleSubscriptionUpdated(r.Context(), event)
    case "customer.subscription.deleted":
        s.handleSubscriptionDeleted(r.Context(), event)
    case "invoice.paid":
        s.handleInvoicePaid(r.Context(), event)
    case "invoice.payment_failed":
        s.handleInvoiceFailed(r.Context(), event)
    case "customer.deleted":
        s.handleCustomerDeleted(r.Context(), event)
    case "charge.refunded":
        s.handleChargeRefunded(r.Context(), event)
    }

    // Log event for idempotency
    sqldb.Exec(r.Context(), `INSERT INTO subscription_events (stripe_event_id, event_type, created_at) VALUES ($1, $2, NOW())`, event.ID, event.Type)

    w.WriteHeader(http.StatusOK)
}
```

## Stripe Connect (Platform Fee Splits)

```go
// For marketplace-style payments (platform takes cut)
params := &stripe.PaymentIntentParams{
    Amount:             stripe.Int64(amount),
    Currency:           stripe.String("usd"),
    ApplicationFeeAmount: stripe.Int64(platformFee),
    TransferData: &stripe.PaymentIntentTransferDataParams{
        Destination: stripe.String(connectedAccountID),
    },
}
```

## Rules

1. **Always validate webhook signatures** — never trust raw webhook body
2. **Idempotent webhook processing** — check `stripe_event_id` before processing
3. **Return 200 immediately** — process heavy logic asynchronously
4. **Store metadata** — include `organization_id` in all Stripe objects
5. **Use test mode** for development — `STRIPE_SECRET_KEY` vs `STRIPE_LIVE_KEY`
6. **Never store card details** — Stripe handles PCI compliance
