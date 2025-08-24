package subscriptions

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"

	"encore.app/server/notifications"
	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
	"github.com/stripe/stripe-go/v82"
	"github.com/stripe/stripe-go/v82/invoice"
	"github.com/stripe/stripe-go/webhook"
)

var secrets struct {
	SecretKey           string
	StripeSecretKey     string
	StripeWebhookSecret string
}

var (
	databaseManager = sqldb.Named("clockee")
	cacheManager    = cache.NewCluster("cache-subscriptions", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

type PlanList struct {
	Plans []*entities.Plan
}

var (
	Plans = cache.NewStructKeyspace[string, PlanList](cacheManager, cache.KeyspaceConfig{
		KeyPattern:    "plans/all_plans",
		DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour),
	})
	WebhookEvents = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
		KeyPattern:    "webhook_events/:key",
		DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour),
	})
)

// WebhookIdempotence
func ensureWebhookIdempotence(ctx context.Context, eventID string) error {
	if _, err := WebhookEvents.Get(ctx, eventID); err == nil {
		return errors.New("webhook event already processed")
	}
	return WebhookEvents.Set(ctx, eventID, "processed")
}

// Stripe client initialization.
var stripeClient = stripe.NewClient(secrets.StripeSecretKey)

//encore:api auth method=GET path=/plans
func GetPlans(ctx context.Context) (*dto.GetPlansResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Check cache first
	cachedPlans, err := Plans.Get(ctx, "all_plans")
	if err == nil && cachedPlans.Plans != nil {
		return &dto.GetPlansResponse{
			Code:    200,
			Message: "plans retrieved successfully from cache",
			Plans:   cachedPlans.Plans,
		}, nil
	}
	if err != nil {
		rlog.Error("failed to fetch plans from cache", "error", err)
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user has admin/owner role
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members 
		WHERE user_id = $1 AND role IN ('admin', 'owner')`, userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not an admin or owner of any organization")
	}

	// Get all plans
	rows, err := tx.Query(ctx, `
		SELECT id, price_id, name, description, limits, free_trial_days, created_at, updated_at
		FROM plans`)
	if err != nil {
		return nil, errors.New("failed to fetch plans: " + err.Error())
	}
	defer rows.Close()

	var plans []*entities.Plan
	for rows.Next() {
		var plan entities.Plan
		err = rows.Scan(
			&plan.Id,
			&plan.PriceId,
			&plan.Name,
			&plan.Description,
			&plan.Limits,
			&plan.FreeTrialDays,
			&plan.CreatedAt,
			&plan.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan plan: " + err.Error())
		}
		plans = append(plans, &plan)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating plans: " + err.Error())
	}

	// Store in cache
	err = Plans.Set(ctx, "all_plans", PlanList{Plans: plans})
	if err != nil {
		rlog.Error("failed to cache plans", "error", err)
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.GetPlansResponse{
		Code:    200,
		Message: "plans retrieved successfully",
		Plans:   plans,
	}, nil
}

//encore:api private method=POST path=/plans
func CreatePlan(ctx context.Context, req *dto.CreatePlanRequest) (*dto.CreatePlanResponse, error) {
	// Validate request
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user has admin/owner role
	var count int
	err = tx.QueryRow(ctx, `
        SELECT COUNT(*) FROM members 
        WHERE user_id = $1 AND role IN ('admin', 'owner')`, userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not an admin or owner of any organization")
	}

	// Create new plan
	now := time.Now()
	newPlan := &entities.Plan{
		Id:            uuid.New().String(),
		PriceId:       req.PriceId,
		Name:          req.Name,
		Description:   req.Description,
		Limits:        req.Limits,
		FreeTrialDays: req.FreeTrialDays,
		CreatedAt:     &now,
		UpdatedAt:     &now,
	}

	// Insert into database
	err = tx.QueryRow(ctx, `
        INSERT INTO plans (id, price_id, name, description, limits, free_trial_days, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING id`, newPlan.Id, newPlan.PriceId, newPlan.Name, newPlan.Description,
		newPlan.Limits, newPlan.FreeTrialDays, newPlan.CreatedAt, newPlan.UpdatedAt).Scan(&newPlan.Id)
	if err != nil {
		return nil, errors.New("failed to create plan: " + err.Error())
	}

	// Invalidate cache
	_, err = Plans.Delete(ctx, "all_plans")
	if err != nil {
		rlog.Error("failed to invalidate plans cache", "error", err)
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CreatePlanResponse{
		Code:    201,
		Message: "plan created successfully",
	}, nil
}

//encore:api auth method=GET path=/subscription
func GetSubscription(ctx context.Context) (*dto.GetSubscriptionResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Fetch active organization and verify membership
	var activeOrganizationID string
	var role string
	err = tx.QueryRow(ctx, `
		SELECT s.active_organization_id, m.role
		FROM sessions s
		JOIN members m ON s.active_organization_id = m.organization_id
		WHERE s.user_id = $1 AND m.user_id = $1 AND s.active_organization_id IS NOT NULL`,
		userID).Scan(&activeOrganizationID, &role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no active organization found or user is not a member")
		}
		return nil, errors.New("failed to fetch active organization: " + err.Error())
	}

	// Verify user is admin or owner
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can get subscriptions")
	}

	// Fetch subscription and plan details
	var subscription entities.Subscription
	var plan entities.Plan
	err = tx.QueryRow(ctx, `
		SELECT 
			s.id, s.organization_id, s.plan_id, s.reference_id, s.stripe_customer_id, 
			s.stripe_subscription_id, s.status, s.period_start, s.period_end, 
			s.cancel_at_period_end, s.seats, s.created_at, s.updated_at,
			p.id, p.price_id, p.name, p.description, p.limits, p.free_trial_days, 
			p.created_at, p.updated_at
		FROM subscriptions s
		JOIN plans p ON s.plan_id = p.id
		WHERE s.organization_id = $1`,
		activeOrganizationID).Scan(
		&subscription.Id, &subscription.OrganizationId, &subscription.PlanId, &subscription.ReferenceId,
		&subscription.StripeCustomerId, &subscription.StripeSubscriptionId, &subscription.Status,
		&subscription.PeriodStart, &subscription.PeriodEnd, &subscription.CancelAtPeriodEnd,
		&subscription.Seats, &subscription.CreatedAt, &subscription.UpdatedAt,
		&plan.Id, &plan.PriceId, &plan.Name, &plan.Description, &plan.Limits,
		&plan.FreeTrialDays, &plan.CreatedAt, &plan.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no subscription found for the active organization")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.GetSubscriptionResponse{
		Code:         200,
		Message:      "subscription retrieved successfully",
		Subscription: &subscription,
		Plan:         &plan,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/checkout
func CreateCheckoutSession(ctx context.Context, organizationId string, req *dto.CreateCheckoutSessionRequest) (*dto.CreateCheckoutSessionResponse, error) {
	// Validate request
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can create checkout session")
	}

	// Fetch plan
	var plan entities.Plan
	err = tx.QueryRow(ctx, `
		SELECT id, price_id, name, description, limits, free_trial_days, created_at, updated_at
		FROM plans WHERE id = $1`, req.PlanId).Scan(
		&plan.Id, &plan.PriceId, &plan.Name, &plan.Description, &plan.Limits, &plan.FreeTrialDays, &plan.CreatedAt, &plan.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("plan not found")
		}
		return nil, errors.New("failed to fetch plan: " + err.Error())
	}

	// Count organization members
	var memberCount int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE organization_id = $1`, organizationId).Scan(&memberCount)
	if err != nil {
		return nil, errors.New("failed to count members: " + err.Error())
	}
	if memberCount > req.Seats {
		return nil, errors.New("seat count must be at least equal to the number of members")
	}

	// Fetch user’s stripe_customer_id
	var user entities.User
	err = tx.QueryRow(ctx, `
		SELECT id, stripe_customer_id, email, name FROM users WHERE id = $1`, userID).Scan(
		&user.Id, &user.StripeCustomerId, &user.Email, &user.Name)
	if err != nil {
		return nil, errors.New("failed to fetch user: " + err.Error())
	}

	// Create Stripe customer if not exists
	var stripeCustomerId string
	if user.StripeCustomerId == nil || *user.StripeCustomerId == "" {
		customerParams := &stripe.CustomerCreateParams{
			Email: stripe.String(user.Email),
			Name:  stripe.String(user.Name),
		}
		customer, stripeCustomerErr := stripeClient.V1Customers.Create(ctx, customerParams)
		if stripeCustomerErr != nil {
			return nil, errors.New("failed to create Stripe customer: " + stripeCustomerErr.Error())
		}
		stripeCustomerId = customer.ID

		// Update user with stripe_customer_id
		_, err = tx.Exec(ctx, `
			UPDATE users SET stripe_customer_id = $1, updated_at = $2 WHERE id = $3`,
			stripeCustomerId, time.Now(), user.Id)
		if err != nil {
			return nil, errors.New("failed to update user: " + err.Error())
		}
	} else {
		stripeCustomerId = *user.StripeCustomerId
	}

	// Create Checkout session
	checkoutParams := &stripe.CheckoutSessionCreateParams{
		Customer: stripe.String(stripeCustomerId),
		Mode:     stripe.String(string(stripe.CheckoutSessionModeSubscription)),
		LineItems: []*stripe.CheckoutSessionCreateLineItemParams{
			{
				Price:    stripe.String(plan.PriceId),
				Quantity: stripe.Int64(1),
			},
		},
		SuccessURL: stripe.String(req.SuccessURL),
		CancelURL:  stripe.String(req.CancelURL),
		Metadata: map[string]string{
			"organization_id": organizationId,
			"plan_id":         plan.Id,
		},
	}
	if plan.FreeTrialDays != nil && *plan.FreeTrialDays > 0 {
		checkoutParams.SubscriptionData = &stripe.CheckoutSessionCreateSubscriptionDataParams{
			TrialPeriodDays: stripe.Int64(int64(*plan.FreeTrialDays)),
		}
	}
	checkoutSession, err := stripeClient.V1CheckoutSessions.Create(ctx, checkoutParams)
	if err != nil {
		return nil, errors.New("failed to create Checkout session: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	_, err = notifications.NotificationEventManager.Publish(ctx, &entities.NotificationEvent{
		Id: uuid.New().String(),
	})
	if err != nil {
		rlog.Error("failed to publish sign-in notification", "error", err)
		return nil, err
	}

	return &dto.CreateCheckoutSessionResponse{
		Code:        200,
		Message:     "checkout session created successfully",
		RedirectURL: checkoutSession.URL,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/portal
func CreateCustomerPortalSession(ctx context.Context, organizationId string, req *dto.CreateCustomerPortalSessionRequest) (*dto.CreateCustomerPortalSessionResponse, error) {
	// Validate request
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can access the customer portal")
	}

	// Fetch user's stripe_customer_id
	var stripeCustomerId string
	err = tx.QueryRow(ctx, `
        SELECT stripe_customer_id FROM users WHERE id = $1`, userID).Scan(&stripeCustomerId)
	if err != nil {
		return nil, errors.New("failed to fetch user: " + err.Error())
	}
	if stripeCustomerId == "" {
		return nil, errors.New("user is not associated with a Stripe customer")
	}

	// Set default return_url if not provided
	returnURL := req.ReturnURL
	if returnURL == "" {
		returnURL = "https://your-app.com/dashboard" // Replace with your default URL
	}

	// Create Stripe Customer Portal session
	portalParams := &stripe.BillingPortalSessionCreateParams{
		Customer:  stripe.String(stripeCustomerId),
		ReturnURL: stripe.String(returnURL),
	}
	portalSession, err := stripeClient.V1BillingPortalSessions.Create(ctx, portalParams)
	if err != nil {
		return nil, errors.New("failed to create customer portal session: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CreateCustomerPortalSessionResponse{
		Code:        200,
		Message:     "customer portal session created successfully",
		RedirectURL: portalSession.URL,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/refund
func CreateRefund(ctx context.Context, organizationId string, req *dto.RefundRequest) (*dto.RefundResponse, error) {
	// Validate request
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can process refunds")
	}

	// Fetch subscription
	var subscription entities.Subscription
	err = tx.QueryRow(ctx, `
        SELECT id, organization_id, stripe_subscription_id
        FROM subscriptions WHERE organization_id = $1`, organizationId).Scan(
		&subscription.Id, &subscription.OrganizationId, &subscription.StripeSubscriptionId)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no subscription found for the organization")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	// Create refund in Stripe
	refundParams := &stripe.RefundCreateParams{
		PaymentIntent: stripe.String(req.PaymentIntentId),
		Amount:        stripe.Int64(int64(req.Amount)),
	}
	if req.Reason != nil {
		refundParams.Reason = stripe.String(*req.Reason)
	}
	stripeRefund, err := stripeClient.V1Refunds.Create(ctx, refundParams)
	if err != nil {
		return nil, errors.New("failed to create refund in Stripe: " + err.Error())
	}

	// Insert refund into database
	refundID := uuid.New().String()
	refund := &entities.Refund{
		Id:                    refundID,
		OrganizationId:        organizationId,
		SubscriptionId:        subscription.Id,
		StripeRefundedId:      stripeRefund.ID,
		StripePaymentIntentId: req.PaymentIntentId,
		Amount:                int(stripeRefund.Amount),
		Currency:              string(stripeRefund.Currency),
		Status:                string(stripeRefund.Status),
		Reason:                req.Reason,
		CreatedAt:             shared.Ptr(time.Now()),
		UpdatedAt:             shared.Ptr(time.Now()),
	}
	_, err = tx.Exec(ctx, `
        INSERT INTO refunds (
            id, organization_id, subscription_id, stripe_refunded_id, stripe_payment_intent_id,
            amount, currency, status, reason, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		refund.Id, refund.OrganizationId, refund.SubscriptionId, refund.StripeRefundedId,
		refund.StripePaymentIntentId, refund.Amount, refund.Currency, refund.Status,
		refund.Reason, refund.CreatedAt, refund.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create refund: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("refund processed", "refund_id", refund.Id, "subscription_id", subscription.Id)
	return &dto.RefundResponse{
		Code:    201,
		Message: "refund processed successfully",
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions
func UpdateSubscription(ctx context.Context, organizationId string, req *dto.UpdateSubscriptionRequest) (*dto.UpdateSubscriptionResponse, error) {
	// Validate request
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can update subscription")
	}

	// Fetch subscription
	var subscription entities.Subscription
	err = tx.QueryRow(ctx, `
        SELECT id, organization_id, plan_id, stripe_subscription_id, seats
        FROM subscriptions WHERE organization_id = $1`, organizationId).Scan(
		&subscription.Id, &subscription.OrganizationId, &subscription.PlanId,
		&subscription.StripeSubscriptionId, &subscription.Seats)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no subscription found for the organization")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	// Fetch new plan (if updating plan)
	var newPlan entities.Plan
	if req.PlanId != "" && req.PlanId != subscription.PlanId {
		err = tx.QueryRow(ctx, `
            SELECT id, price_id FROM plans WHERE id = $1`, req.PlanId).Scan(
			&newPlan.Id, &newPlan.PriceId)
		if err != nil {
			if err == sqldb.ErrNoRows {
				return nil, errors.New("plan not found")
			}
			return nil, errors.New("failed to fetch plan: " + err.Error())
		}
	}

	// Validate seats
	var memberCount int
	err = tx.QueryRow(ctx, `
        SELECT COUNT(*) FROM members WHERE organization_id = $1`, organizationId).Scan(&memberCount)
	if err != nil {
		return nil, errors.New("failed to count members: " + err.Error())
	}
	if req.Seats < memberCount {
		return nil, errors.New("seat count must be at least equal to the number of members")
	}

	// Update subscription in Stripe
	subscriptionParams := &stripe.SubscriptionUpdateParams{
		CancelAtPeriodEnd: stripe.Bool(false), // Reset cancellation
		Items: []*stripe.SubscriptionUpdateItemParams{
			{
				ID:       subscription.StripeSubscriptionId, //
				Quantity: stripe.Int64(int64(req.Seats)),
			},
		},
	}
	if req.PlanId != "" && req.PlanId != subscription.PlanId {
		subscriptionParams.Items[0].Price = stripe.String(newPlan.PriceId)
	}
	stripeSubscription, err := stripeClient.V1Subscriptions.Update(ctx, *subscription.StripeSubscriptionId, subscriptionParams)
	if err != nil {
		return nil, errors.New("failed to update subscription in Stripe: " + err.Error())
	}

	// Update subscription in database
	_, err = tx.Exec(ctx, `
        UPDATE subscriptions SET
            plan_id = $1, seats = $2, status = $3, period_start = $4, period_end = $5,
            cancel_at_period_end = $6, updated_at = $7
        WHERE id = $8`,
		newPlan.Id, req.Seats, string(stripeSubscription.Status),
		time.Unix(stripeSubscription.Items.Data[0].CurrentPeriodStart, 0),
		time.Unix(stripeSubscription.Items.Data[0].CurrentPeriodEnd, 0),
		stripeSubscription.CancelAtPeriodEnd, time.Now(), subscription.Id)
	if err != nil {
		return nil, errors.New("failed to update subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription updated", "subscription_id", subscription.Id, "organization_id", organizationId)
	return &dto.UpdateSubscriptionResponse{
		Code:    200,
		Message: "subscription updated successfully",
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/cancel
func CancelSubscription(ctx context.Context, organizationId string) (*dto.CancelSubscriptionResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can cancel subscription")
	}

	// Fetch subscription
	var subscription entities.Subscription
	err = tx.QueryRow(ctx, `
        SELECT id, stripe_subscription_id, status
        FROM subscriptions WHERE organization_id = $1`, organizationId).Scan(
		&subscription.Id, &subscription.StripeSubscriptionId, &subscription.Status)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no subscription found for the organization")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	// Check if already canceled
	if *subscription.Status == "canceled" {
		return nil, errors.New("subscription is already canceled")
	}

	// Cancel subscription in Stripe
	stripeSubscription, err := stripeClient.V1Subscriptions.Update(ctx, *subscription.StripeSubscriptionId, &stripe.SubscriptionUpdateParams{
		CancelAtPeriodEnd: stripe.Bool(true),
	})
	if err != nil {
		return nil, errors.New("failed to cancel subscription in Stripe: " + err.Error())
	}

	// Update subscription in database
	_, err = tx.Exec(ctx, `
        UPDATE subscriptions SET
            status = $1, cancel_at_period_end = $2, updated_at = $3
        WHERE id = $4`,
		string(stripeSubscription.Status), stripeSubscription.CancelAtPeriodEnd, time.Now(), subscription.Id)
	if err != nil {
		return nil, errors.New("failed to update subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription canceled", "subscription_id", subscription.Id, "organization_id", organizationId)
	return &dto.CancelSubscriptionResponse{
		Code:    200,
		Message: "subscription canceled successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/invoices
func GetInvoices(ctx context.Context, organizationId string) (*dto.GetInvoicesResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can get invoices")
	}

	// Fetch subscription
	var stripeCustomerId, stripeSubscriptionId string
	err = tx.QueryRow(ctx, `
        SELECT stripe_customer_id, stripe_subscription_id
        FROM subscriptions WHERE organization_id = $1`, organizationId).Scan(
		&stripeCustomerId, &stripeSubscriptionId)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no subscription found for the organization")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	// Fetch invoices from Stripe
	params := &stripe.InvoiceListParams{
		Customer:     stripe.String(stripeCustomerId),
		Subscription: stripe.String(stripeSubscriptionId),
	}
	invoices := invoice.List(params)

	// Map Stripe invoices to entities
	var invoiceEntities []*entities.Invoice
	for invoices.Next() {
		invoice := invoices.Invoice()
		invoiceEntities = append(invoiceEntities, &entities.Invoice{
			Id:          invoice.ID,
			Number:      invoice.Number,
			AmountDue:   int(invoice.AmountDue),
			AmountPaid:  int(invoice.AmountPaid),
			Currency:    string(invoice.Currency),
			Status:      string(invoice.Status),
			InvoiceURL:  invoice.HostedInvoiceURL,
			PDFURL:      invoice.InvoicePDF,
			PeriodStart: time.Unix(invoice.PeriodStart, 0),
			PeriodEnd:   time.Unix(invoice.PeriodEnd, 0),
			CreatedAt:   time.Unix(invoice.Created, 0),
		})
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.GetInvoicesResponse{
		Code:     200,
		Message:  "invoices retrieved successfully",
		Invoices: invoiceEntities,
	}, nil
}

//encore:api public raw method=POST path=/stripe/webhook
func StripeWebhook(w http.ResponseWriter, req *http.Request) {
	const MaxBodyBytes = int64(65536)
	req.Body = http.MaxBytesReader(w, req.Body, MaxBodyBytes)

	// Read the request body
	body, err := io.ReadAll(req.Body)
	if err != nil {
		rlog.Error("failed to read webhook body", "error", err)
		http.Error(w, "Failed to read webhook body", http.StatusBadRequest)
		return
	}

	// Verify the webhook signature
	event, err := webhook.ConstructEvent(body, req.Header.Get("Stripe-Signature"), secrets.StripeWebhookSecret)
	if err != nil {
		rlog.Error("failed to verify webhook signature", "error", err)
		http.Error(w, "Webhook signature verification failed", http.StatusBadRequest)
		return
	}

	// Ensure idempotence
	if err := ensureWebhookIdempotence(req.Context(), event.ID); err != nil {
		rlog.Info("webhook already processed", "event_id", event.ID)
		w.WriteHeader(http.StatusOK)
		return
	}

	// Handle specific Stripe events
	ctx := req.Context()
	switch event.Type {
	case "checkout.session.completed":
		var checkoutSession stripe.CheckoutSession
		if err := json.Unmarshal(event.Data.Raw, &checkoutSession); err != nil {
			rlog.Error("failed to parse checkout.session.completed event", "error", err)
			http.Error(w, "Failed to parse checkout session event", http.StatusBadRequest)
			return
		}
		if err := handleCheckoutSessionCompleted(ctx, &checkoutSession); err != nil {
			rlog.Error("failed to handle checkout.session.completed", "error", err)
			http.Error(w, "Failed to process checkout session completion", http.StatusInternalServerError)
			return
		}

	case "customer.subscription.created":
		var subscription stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &subscription); err != nil {
			rlog.Error("failed to parse subscription.created event", "error", err)
			http.Error(w, "Failed to parse subscription event", http.StatusBadRequest)
			return
		}
		if err := handleSubscriptionCreated(ctx, &subscription); err != nil {
			rlog.Error("failed to handle subscription.created", "error", err)
			http.Error(w, "Failed to process subscription creation", http.StatusInternalServerError)
			return
		}

	case "customer.subscription.updated":
		var subscription stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &subscription); err != nil {
			rlog.Error("failed to parse subscription.updated event", "error", err)
			http.Error(w, "Failed to parse subscription event", http.StatusBadRequest)
			return
		}
		if err := handleSubscriptionUpdated(ctx, &subscription); err != nil {
			rlog.Error("failed to handle subscription.updated", "error", err)
			http.Error(w, "Failed to process subscription update", http.StatusInternalServerError)
			return
		}

	case "customer.subscription.deleted":
		var subscription stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &subscription); err != nil {
			rlog.Error("failed to parse subscription.deleted event", "error", err)
			http.Error(w, "Failed to parse subscription event", http.StatusBadRequest)
			return
		}
		if err := handleSubscriptionDeleted(ctx, &subscription); err != nil {
			rlog.Error("failed to handle subscription.deleted", "error", err)
			http.Error(w, "Failed to process subscription deletion", http.StatusInternalServerError)
			return
		}

	case "invoice.paid":
		var invoice stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &invoice); err != nil {
			rlog.Error("failed to parse invoice.paid event", "error", err)
			http.Error(w, "Failed to parse invoice event", http.StatusBadRequest)
			return
		}

	case "invoice.payment_failed":
		var invoice stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &invoice); err != nil {
			rlog.Error("failed to parse invoice.payment_failed event", "error", err)
			http.Error(w, "Failed to parse invoice event", http.StatusBadRequest)
			return
		}

	case "customer.subscription.trial_will_end":
		var subscription stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &subscription); err != nil {
			rlog.Error("failed to parse subscription.trial_will_end event", "error", err)
			http.Error(w, "Failed to parse subscription event", http.StatusBadRequest)
			return
		}

	default:
		rlog.Info("unhandled event type", "type", event.Type)
	}

	// Respond with success
	w.WriteHeader(http.StatusOK)
}

// handleCheckoutSessionCompleted processes the checkout.session.completed event
func handleCheckoutSessionCompleted(ctx context.Context, checkoutSession *stripe.CheckoutSession) error {
	// Verify that the checkout session is for a subscription
	if checkoutSession.Mode != stripe.CheckoutSessionModeSubscription || checkoutSession.Subscription == nil {
		rlog.Info("ignoring non-subscription checkout session", "session_id", checkoutSession.ID)
		return nil
	}

	// Fetch the subscription details
	subscription, err := stripeClient.V1Subscriptions.Retrieve(ctx, checkoutSession.Subscription.ID, nil)
	if err != nil {
		return errors.New("failed to fetch subscription: " + err.Error())
	}

	if len(subscription.Items.Data) == 0 {
		return errors.New("no subscription items found")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Fetch plan by price_id
	var planID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM plans WHERE price_id = $1`, subscription.Items.Data[0].Price.ID).Scan(&planID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return errors.New("plan not found")
		}
		return errors.New("failed to fetch plan: " + err.Error())
	}

	organizationID, ok := checkoutSession.Metadata["organization_id"]
	if !ok {
		return errors.New("organization_id not found in checkout session metadata")
	}

	// Check if subscription already exists to avoid duplicates
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM subscriptions WHERE stripe_subscription_id = $1`, subscription.ID).Scan(&count)
	if err != nil {
		return errors.New("failed to check subscription existence: " + err.Error())
	}
	if count > 0 {
		rlog.Info("subscription already exists", "subscription_id", subscription.ID)
		return nil // Idempotent: skip if already processed
	}

	// Insert subscription
	subscriptionID := uuid.New().String()
	referenceID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO subscriptions (
			id, organization_id, plan_id, reference_id, stripe_customer_id, stripe_subscription_id, 
			status, period_start, period_end, cancel_at_period_end, seats, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
		subscriptionID, organizationID, planID, referenceID, subscription.Customer.ID, subscription.ID,
		string(subscription.Status), time.Unix(subscription.Items.Data[0].CurrentPeriodStart, 0),
		time.Unix(subscription.Items.Data[0].CurrentPeriodEnd, 0), subscription.CancelAtPeriodEnd,
		subscription.Items.Data[0].Quantity, time.Now(), time.Now())
	if err != nil {
		return errors.New("failed to create subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription created from checkout session", "subscription_id", subscription.ID, "session_id", checkoutSession.ID)
	return nil
}

// handleSubscriptionCreated processes the customer.subscription.created event
func handleSubscriptionCreated(ctx context.Context, subscription *stripe.Subscription) error {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription created", "subscription_id", subscription.ID)
	return nil
}

// handleSubscriptionUpdated processes the customer.subscription.updated event
func handleSubscriptionUpdated(ctx context.Context, subscription *stripe.Subscription) error {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Fetch plan by price_id
	var planID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM plans WHERE price_id = $1`, subscription.Items.Data[0].Price.ID).Scan(&planID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return errors.New("plan not found")
		}
		return errors.New("failed to fetch plan: " + err.Error())
	}

	// Update subscription
	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET
			plan_id = $1, status = $2, period_start = $3, period_end = $4, 
			cancel_at_period_end = $5, seats = $6, updated_at = $7
		WHERE stripe_subscription_id = $8`,
		planID, string(subscription.Status), time.Unix(subscription.Items.Data[0].CurrentPeriodStart, 0),
		time.Unix(subscription.Items.Data[0].CurrentPeriodEnd, 0), subscription.CancelAtPeriodEnd,
		subscription.Items.Data[0].Quantity, time.Now(), subscription.ID)
	if err != nil {
		return errors.New("failed to update subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription updated", "subscription_id", subscription.ID)
	return nil
}

// handleSubscriptionDeleted processes the customer.subscription.deleted event
func handleSubscriptionDeleted(ctx context.Context, subscription *stripe.Subscription) error {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Delete subscription
	_, err = tx.Exec(ctx, `
		DELETE FROM subscriptions WHERE stripe_subscription_id = $1`, subscription.ID)
	if err != nil {
		return errors.New("failed to delete subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription deleted", "subscription_id", subscription.ID)
	return nil
}
