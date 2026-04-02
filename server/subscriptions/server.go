package subscriptions

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
	"github.com/stripe/stripe-go/v83"
	"github.com/stripe/stripe-go/v83/webhook"
)

var secrets struct {
	SecretKey           string
	StripeSecretKey     string
	StripeWebhookSecret string
}

var (
	databaseManager = sqldb.NewDatabase("subscriptions", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("cache-subscriptions", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	stripeClient    = stripe.NewClient(secrets.StripeSecretKey)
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

// ensureWebhookIdempotence checks if the webhook event has already been processed
// Uses database for durable idempotency across multiple instances
func ensureWebhookIdempotence(ctx context.Context, eventID string) error {
	// Try to insert - if conflict, event already exists
	_, err := databaseManager.Exec(ctx, `
		INSERT INTO stripe_events (id, stripe_event_id, event_type, payload, processed, created_at, updated_at)
		VALUES ($1, $2, 'webhook_received', '{}', false, NOW(), NOW())
		ON CONFLICT (stripe_event_id) DO NOTHING`,
		uuid.New().String(), eventID)
	if err != nil {
		rlog.Error("failed to ensure webhook idempotency", "error", err, "event_id", eventID)
		return &errs.Error{Code: errs.Internal, Message: "failed to ensure webhook idempotency"}
	}
	return nil
}

// GetPlanFeatureLimit fetches the int_value for a feature_key from plan_features (returns 0 for unlimited/no limit).
func GetPlanFeatureLimit(ctx context.Context, planID string, featureKey string) (int64, error) {
	var limit sql.NullInt64
	err := databaseManager.QueryRow(ctx, `
		SELECT int_value
		FROM plan_features
		WHERE plan_id = $1
		  AND feature_key = $2
		  AND value_type = 'int'
	`, planID, featureKey).Scan(&limit)
	if err == sql.ErrNoRows {
		return 0, nil // unlimited
	}
	if err != nil {
		return 0, err
	}
	if !limit.Valid {
		return 0, nil // unlimited
	}
	return limit.Int64, nil
}

//encore:api auth method=GET path=/plans
func GetPlans(ctx context.Context) (*dto.GetPlansResponse, error) {

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Check cache
	cachedPlans, err := Plans.Get(ctx, "all_plans")
	if err == nil && cachedPlans.Plans != nil {
		return &dto.GetPlansResponse{
			Code:    200,
			Message: "plans retrieved successfully from cache",
			Plans:   cachedPlans.Plans,
		}, nil
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	// Verify user has access (e.g., member of an organization)
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1`, userID).Scan(&count)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to verify user: %v", err)}
	}
	if count == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of any organization"}
	}

	rows, err := tx.Query(ctx, `
			SELECT
	    p.id,
	    p.product_id,
	    p.price_id,
	    p.name,
	    p.description,
	    p.price,
	    p.currency,
	    p.interval,
	    p.interval_count,
	    p.free_trial_days,
	    p.is_active,
	    p.is_popular,
	    p.sort_order,
	    p.created_at,
	    p.updated_at,
	    COALESCE(
	        jsonb_agg(
	            jsonb_build_object(
	                'feature_key', pf.feature_key,
	                'value_type', pf.value_type,
	                'int_value', pf.int_value,
	                'bool_value', pf.bool_value,
	                'is_hard_limit', pf.is_hard_limit
	            )
	        ) FILTER (WHERE pf.feature_key IS NOT NULL),
	        '[]'
	    ) AS features
	FROM plans p
	LEFT JOIN plan_features pf ON pf.plan_id = p.id
	WHERE p.deleted_at IS NULL AND p.is_active = true
	GROUP BY p.id
	ORDER BY p.sort_order`)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch plans: %v", err)}
	}
	defer rows.Close()

	var plans []*entities.Plan
	var features []byte
	for rows.Next() {
		var plan entities.Plan
		err = rows.Scan(
			&plan.Id,
			&plan.ProductId,
			&plan.PriceId,
			&plan.Name,
			&plan.Description,
			&plan.Price,
			&plan.Currency,
			&plan.Interval,
			&plan.IntervalCount,
			&plan.FreeTrialDays,
			&plan.IsActive,
			&plan.IsPopular,
			&plan.SortOrder,
			&plan.CreatedAt,
			&plan.UpdatedAt,
			&features,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan plan: %v", err)}
		}
		plan.Features = features
		plans = append(plans, &plan)
	}

	// Cache the plans
	err = Plans.Set(ctx, "all_plans", PlanList{Plans: plans})
	if err != nil {
		rlog.Error("failed to cache plans", "error", err)
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.GetPlansResponse{
		Code:    200,
		Message: "plans retrieved successfully",
		Plans:   plans,
	}, nil
}

//encore:api private method=POST path=/plans
func CreatePlan(ctx context.Context, req *dto.CreatePlanRequest) (*dto.CreatePlanResponse, error) {

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	// Verify super_admin role (assuming only super_admins can create plans)
	var userRole string
	err = tx.QueryRow(ctx, `SELECT role FROM users WHERE id = $1`, userID).Scan(&userRole)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch user role: %v", err)}
	}
	if userRole != "super_admin" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only super admins can create plans"}
	}

	now := time.Now()
	planID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO plans (id, product_id, price_id, name, description, price, currency, interval, interval_count,
		                   features, free_trial_days, is_active, is_popular, sort_order, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
		planID, req.ProductId, req.PriceId, req.Name, req.Description, req.Price, req.Currency, req.Interval, req.IntervalCount,
		req.Features, req.FreeTrialDays, req.IsActive, req.IsPopular, req.SortOrder, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create plan: %v", err)}
	}

	// Invalidate cache
	Plans.Delete(ctx, "all_plans")

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.CreatePlanResponse{
		Code:    201,
		Message: "plan created successfully",
	}, nil
}

//encore:api auth method=GET path=/subscription
func GetSubscription(ctx context.Context) (*dto.GetSubscriptionResponse, error) {

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	var activeOrgID string
	err = tx.QueryRow(ctx, `
		SELECT active_organization_id FROM sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, userID).Scan(&activeOrgID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "no active session or organization found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch active organization: %v", err)}
	}

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`, userID, activeOrgID).Scan(&role)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to verify membership: %v", err)}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can view subscription"}
	}

	var subscription entities.Subscription
	err = tx.QueryRow(ctx, `
		SELECT id, organization_id, plan_id, stripe_subscription_id, stripe_customer_id, status, period_start,
		       period_end, cancel_at_period_end, canceled_at, cancel_reason, trial_start, trial_end, seats, metadata, created_at, updated_at
		FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL`, activeOrgID).Scan(
		&subscription.Id, &subscription.OrganizationId, &subscription.PlanId, &subscription.StripeSubscriptionId, &subscription.StripeCustomerId, &subscription.Status, &subscription.PeriodStart,
		&subscription.PeriodEnd, &subscription.CancelAtPeriodEnd, &subscription.CanceledAt, &subscription.CancelReason, &subscription.TrialStart, &subscription.TrialEnd, &subscription.Seats, &subscription.Metadata, &subscription.CreatedAt, &subscription.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription: %v", err)}
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.GetSubscriptionResponse{
		Code:         200,
		Message:      "subscription retrieved successfully",
		Subscription: &subscription,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/checkout
func CreateCheckoutSession(ctx context.Context, organizationId string, req *dto.CreateCheckoutSessionRequest) (*dto.CreateCheckoutSessionResponse, error) {

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to verify membership: %v", err)}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can create checkout sessions"}
	}

	var plan entities.Plan
	err = tx.QueryRow(ctx, `
		SELECT id, product_id, price_id, name, features, free_trial_days
		FROM plans WHERE id = $1 AND deleted_at IS NULL`, req.PlanId).Scan(
		&plan.Id, &plan.ProductId, &plan.PriceId, &plan.Name, &plan.Features, &plan.FreeTrialDays)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "plan not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch plan: %v", err)}
	}
	// Enforce plan limit: staff_members (seats)
	staffLimit, err := GetPlanFeatureLimit(ctx, plan.Id, "staff_members")
	if err != nil {
		rlog.Error("failed to fetch staff_members limit", "error", err, "plan_id", plan.Id)
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to validate plan limits"}
	}
	if staffLimit > 0 && int64(req.Seats) > staffLimit {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: fmt.Sprintf("requested seats (%d) exceed plan limit (%d)", req.Seats, staffLimit)}
	}

	var memberCount int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&memberCount)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count members: %v", err)}
	}
	if req.Seats < memberCount {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "seats must be at least the number of members"}
	}

	var stripeCustomerID *string
	err = tx.QueryRow(ctx, `
		SELECT stripe_customer_id FROM organizations WHERE id = $1 AND deleted_at IS NULL`, organizationId).Scan(&stripeCustomerID)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch organization: %v", err)}
	}

	if stripeCustomerID == nil {
		var email, name string
		err = tx.QueryRow(ctx, `
		SELECT email, name FROM users WHERE id = $1`, userID).Scan(&email, &name)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch user: %v", err)}
		}

		customerParams := &stripe.CustomerCreateParams{
			Email: stripe.String(email),
			Name:  stripe.String(name),
			Metadata: map[string]string{
				"organization_id": organizationId,
			},
		}
		cust, err := stripeClient.V1Customers.Create(ctx, customerParams)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create Stripe customer: %v", err)}
		}
		stripeCustomerID = &cust.ID

		_, err = tx.Exec(ctx, `
			UPDATE organizations SET stripe_customer_id = $1, updated_at = $2 WHERE id = $3`, *stripeCustomerID, time.Now(), organizationId)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update organization: %v", err)}
		}
	}

	checkoutParams := &stripe.CheckoutSessionCreateParams{
		Customer:                stripe.String(*stripeCustomerID),
		Mode:                    stripe.String(string(stripe.CheckoutSessionModeSubscription)),
		PaymentMethodCollection: stripe.String("if_required"),
		AllowPromotionCodes:     stripe.Bool(true),
		LineItems: []*stripe.CheckoutSessionCreateLineItemParams{
			{
				Price:    stripe.String(plan.PriceId),
				Quantity: stripe.Int64(int64(req.Seats)),
			},
		},
		SuccessURL: stripe.String(req.SuccessURL),
		CancelURL:  stripe.String(req.CancelURL),
		SubscriptionData: &stripe.CheckoutSessionCreateSubscriptionDataParams{
			Metadata: map[string]string{
				"organization_id": organizationId,
				"plan_id":         plan.Id,
			},
			TrialSettings: &stripe.CheckoutSessionCreateSubscriptionDataTrialSettingsParams{
				EndBehavior: &stripe.CheckoutSessionCreateSubscriptionDataTrialSettingsEndBehaviorParams{
					MissingPaymentMethod: stripe.String("cancel"),
				},
			},
		},
	}
	if plan.FreeTrialDays > 0 {
		checkoutParams.SubscriptionData.TrialPeriodDays = stripe.Int64(int64(plan.FreeTrialDays))
	}

	checkoutSession, err := stripeClient.V1CheckoutSessions.Create(ctx, checkoutParams)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create checkout session: %v", err)}
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.CreateCheckoutSessionResponse{
		Code:        200,
		Message:     "checkout session created successfully",
		RedirectURL: checkoutSession.URL,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/portal
func CreateCustomerPortalSession(ctx context.Context, organizationId string, req *dto.CreateCustomerPortalSessionRequest) (*dto.CreateCustomerPortalSessionResponse, error) {

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to verify membership: %v", err)}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can create customer portal sessions"}
	}

	var stripeCustomerID *string
	err = tx.QueryRow(ctx, `
		SELECT stripe_customer_id FROM organizations WHERE id = $1 AND deleted_at IS NULL`, organizationId).Scan(&stripeCustomerID)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch organization: %v", err)}
	}
	if stripeCustomerID == nil {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "organization has no Stripe customer ID"}
	}

	portalParams := &stripe.BillingPortalSessionCreateParams{
		Customer:  stripe.String(*stripeCustomerID),
		ReturnURL: stripe.String(req.ReturnURL),
	}

	portalSession, err := stripeClient.V1BillingPortalSessions.Create(ctx, portalParams)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create customer portal session: %v", err)}
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.CreateCustomerPortalSessionResponse{
		Code:        200,
		Message:     "customer portal session created successfully",
		RedirectURL: portalSession.URL,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/refund
func CreateRefund(ctx context.Context, organizationId string, req *dto.RefundRequest) (*dto.RefundResponse, error) {

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to verify membership: %v", err)}
	}
	if role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only organization owners can issue refunds"}
	}

	var paymentID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM payments WHERE organization_id = $1 AND stripe_payment_intent_id = $2 AND deleted_at IS NULL`, organizationId, req.PaymentIntentId).Scan(&paymentID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "payment not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch payment: %v", err)}
	}

	refundParams := &stripe.RefundCreateParams{
		PaymentIntent: stripe.String(req.PaymentIntentId),
		Amount:        stripe.Int64(req.Amount),
		Reason:        stripe.String(req.Reason),
	}

	stripeRefund, err := stripeClient.V1Refunds.Create(ctx, refundParams)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create refund: %v", err)}
	}

	refundID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO refunds (id, payment_id, stripe_refund_id, amount, currency, reason, description, status, failure_reason, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		refundID, paymentID, stripeRefund.ID, stripeRefund.Amount, string(stripeRefund.Currency), string(stripeRefund.Reason), req.Description, string(stripeRefund.Status), stripeRefund.FailureReason, nil, time.Now(), time.Now())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to insert refund: %v", err)}
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.RefundResponse{
		Code:    200,
		Message: "refund created successfully",
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions
func UpdateSubscription(ctx context.Context, organizationId string, req *dto.UpdateSubscriptionRequest) (*dto.UpdateSubscriptionResponse, error) {

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to verify membership: %v", err)}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can update subscriptions"}
	}

	var subscription entities.Subscription
	var subscriptionStatus string
	err = tx.QueryRow(ctx, `
		SELECT id, stripe_subscription_id, seats, status FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(
		&subscription.Id, &subscription.StripeSubscriptionId, &subscription.Seats, &subscriptionStatus)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription: %v", err)}
	}

	// State guard: prevent mutations on canceled subscriptions
	if subscriptionStatus == "canceled" {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "cannot update a canceled subscription"}
	}

	// State guard: check for pending updates (from Stripe)
	if subscriptionStatus == "past_due" || subscriptionStatus == "unpaid" {
		rlog.Warn("subscription has payment issues", "organization_id", organizationId, "status", subscriptionStatus)
	}

	var newPlanPriceID string
	var newPlanID string
	if req.PlanId != "" {
		err = tx.QueryRow(ctx, `
			SELECT price_id FROM plans WHERE id = $1 AND deleted_at IS NULL`, req.PlanId).Scan(&newPlanPriceID)
		if err != nil {
			if err == sqldb.ErrNoRows {
				return nil, &errs.Error{Code: errs.NotFound, Message: "plan not found"}
			}
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch plan: %v", err)}
		}
		newPlanID = req.PlanId
		// Enforce new plan limit: staff_members (seats)
		staffLimit, err := GetPlanFeatureLimit(ctx, newPlanID, "staff_members")
		if err != nil {
			rlog.Error("failed to fetch staff_members limit", "error", err, "plan_id", newPlanID)
			return nil, &errs.Error{Code: errs.Internal, Message: "failed to validate plan limits"}
		}
		if staffLimit > 0 && int64(req.Seats) > staffLimit {
			return nil, &errs.Error{Code: errs.InvalidArgument, Message: fmt.Sprintf("requested seats (%d) exceed plan limit (%d)", req.Seats, staffLimit)}
		}
	}

	var memberCount int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&memberCount)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count members: %v", err)}
	}
	if req.Seats < int64(memberCount) {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "seats must be at least the number of members"}
	}

	stripeSub, err := stripeClient.V1Subscriptions.Retrieve(ctx, subscription.StripeSubscriptionId, nil)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription from Stripe: %v", err)}
	}

	// Ensure subscription has items before accessing
	if len(stripeSub.Items.Data) == 0 {
		return nil, &errs.Error{Code: errs.Internal, Message: "subscription has no items"}
	}

	updateParams := &stripe.SubscriptionUpdateParams{
		CancelAtPeriodEnd: stripe.Bool(false),
		Items: []*stripe.SubscriptionUpdateItemParams{
			{
				ID:       stripe.String(stripeSub.Items.Data[0].ID),
				Quantity: stripe.Int64(req.Seats),
			},
		},
	}

	// Add proration behavior based on plan change
	if newPlanPriceID != "" {
		updateParams.Items[0].Price = stripe.String(newPlanPriceID)

		// Get current plan price to determine if upgrade or downgrade
		var currentPlanPrice float64
		err = tx.QueryRow(ctx, `
			SELECT p.price FROM plans p
			JOIN subscriptions s ON s.plan_id = p.id
			WHERE s.organization_id = $1 AND s.deleted_at IS NULL`, organizationId).Scan(&currentPlanPrice)
		if err == nil {
			var newPlanPrice float64
			err = tx.QueryRow(ctx, `SELECT price FROM plans WHERE id = $1`, req.PlanId).Scan(&newPlanPrice)
			if err == nil {
				// Upgrade: charge immediately (always_invoice)
				// Downgrade: create prorations (credit on next invoice)
				if newPlanPrice > currentPlanPrice {
					updateParams.ProrationBehavior = stripe.String("always_invoice")
					rlog.Info("upgrading subscription - proration will be invoiced immediately", "organization_id", organizationId)
				} else if newPlanPrice < currentPlanPrice {
					updateParams.ProrationBehavior = stripe.String("create_prorations")
					rlog.Info("downgrading subscription - prorations will be applied to next invoice", "organization_id", organizationId)
				}
			}
		}
	}

	_, err = stripeClient.V1Subscriptions.Update(ctx, subscription.StripeSubscriptionId, updateParams)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update subscription in Stripe: %v", err)}
	}

	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET seats = $1, updated_at = $2 WHERE id = $3`, req.Seats, time.Now(), subscription.Id)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update subscription: %v", err)}
	}
	if newPlanID != "" {
		_, err = tx.Exec(ctx, `
			UPDATE subscriptions SET plan_id = $1, updated_at = $2 WHERE id = $3`, newPlanID, time.Now(), subscription.Id)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update plan: %v", err)}
		}
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.UpdateSubscriptionResponse{
		Code:    200,
		Message: "subscription updated successfully",
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/cancel
func CancelSubscription(ctx context.Context, organizationId string) (*dto.CancelSubscriptionResponse, error) {

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to verify membership: %v", err)}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can cancel subscriptions"}
	}

	var stripeSubID string
	var subscriptionStatus string
	err = tx.QueryRow(ctx, `
		SELECT stripe_subscription_id, status FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&stripeSubID, &subscriptionStatus)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription: %v", err)}
	}

	// State guard: prevent cancel on already canceled subscriptions
	if subscriptionStatus == "canceled" {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "subscription is already canceled"}
	}

	_, err = stripeClient.V1Subscriptions.Cancel(ctx, stripeSubID, nil)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to cancel subscription in Stripe: %v", err)}
	}

	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET status = 'canceled', canceled_at = $1, updated_at = $2 WHERE organization_id = $3`,
		time.Now(), time.Now(), organizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update subscription: %v", err)}
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.CancelSubscriptionResponse{
		Code:    200,
		Message: "subscription canceled successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/invoices
func GetInvoices(ctx context.Context, organizationId string, req *dto.GetInvoicesRequest) (*dto.GetInvoicesResponse, error) {

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Normalize pagination
	req.Normalize()

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to verify membership: %v", err)}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can view invoices"}
	}

	// Get total count for pagination
	var totalCount int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM invoices WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&totalCount)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count invoices: %v", err)}
	}

	rows, err := tx.Query(ctx, `
		SELECT id, organization_id, subscription_id, stripe_invoice_id, amount_due, amount_paid, amount_remaining, currency, status, invoice_pdf, hosted_invoice_url, due_date, paid_at, created_at, updated_at
		FROM invoices WHERE organization_id = $1 AND deleted_at IS NULL 
		ORDER BY created_at DESC 
		LIMIT $2 OFFSET $3`, organizationId, req.Limit, req.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch invoices: %v", err)}
	}
	defer rows.Close()

	var invoices []*entities.Invoice
	for rows.Next() {
		var invoice entities.Invoice
		err = rows.Scan(
			&invoice.Id, &invoice.OrganizationId, &invoice.SubscriptionId, &invoice.StripeInvoiceId, &invoice.AmountDue, &invoice.AmountPaid, &invoice.AmountRemaining, &invoice.Currency, &invoice.Status, &invoice.InvoicePdf, &invoice.HostedInvoiceUrl, &invoice.DueDate, &invoice.PaidAt, &invoice.CreatedAt, &invoice.UpdatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan invoice: %v", err)}
		}
		invoices = append(invoices, &invoice)
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	pagination := req.BuildResponse(totalCount)

	return &dto.GetInvoicesResponse{
		Code:         200,
		Message:      "invoices retrieved successfully",
		Invoices:     invoices,
		PageResponse: pagination,
	}, nil
}

//encore:api public raw method=POST path=/stripe/webhook
func StripeWebhook(w http.ResponseWriter, req *http.Request) {

	const MaxBodyBytes = int64(65536)
	req.Body = http.MaxBytesReader(w, req.Body, MaxBodyBytes)

	body, err := io.ReadAll(req.Body)
	if err != nil {
		rlog.Error("failed to read webhook body", "error", err)
		http.Error(w, "Failed to read webhook body", http.StatusBadRequest)
		return
	}

	event, err := webhook.ConstructEvent(body, req.Header.Get("Stripe-Signature"), secrets.StripeWebhookSecret)
	if err != nil {
		rlog.Error("failed to verify webhook signature", "error", err)
		http.Error(w, "Webhook signature verification failed", http.StatusBadRequest)
		return
	}

	if err := ensureWebhookIdempotence(req.Context(), event.ID); err != nil {
		rlog.Info("webhook event already processed", "event_id", event.ID)
		w.WriteHeader(http.StatusOK)
		return
	}

	if err := handleStripeEvent(req.Context(), event.ID, string(event.Type), event.Data.Raw); err != nil {
		rlog.Error("failed to handle stripe event", "error", err)
		http.Error(w, "Failed to handle event", http.StatusInternalServerError)
		return
	}

	switch event.Type {
	case "checkout.session.completed":
		var session stripe.CheckoutSession
		if err := json.Unmarshal(event.Data.Raw, &session); err != nil {
			rlog.Error("failed to parse checkout.session.completed", "error", err)
			http.Error(w, "Failed to parse event", http.StatusBadRequest)
			return
		}
		if err := handleCheckoutSessionCompleted(req.Context(), &session); err != nil {
			rlog.Error("failed to handle checkout.session.completed", "error", err)
			http.Error(w, "Failed to handle event", http.StatusInternalServerError)
			return
		}

	case "customer.subscription.created":
		var sub stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &sub); err != nil {
			rlog.Error("failed to parse customer.subscription.created", "error", err)
			http.Error(w, "Failed to parse event", http.StatusBadRequest)
			return
		}
		if err := handleSubscriptionCreated(req.Context(), &sub); err != nil {
			rlog.Error("failed to handle customer.subscription.created", "error", err)
			http.Error(w, "Failed to handle event", http.StatusInternalServerError)
			return
		}

	case "customer.subscription.updated":
		var sub stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &sub); err != nil {
			rlog.Error("failed to parse customer.subscription.updated", "error", err)
			http.Error(w, "Failed to parse event", http.StatusBadRequest)
			return
		}
		if err := handleSubscriptionUpdated(req.Context(), &sub); err != nil {
			rlog.Error("failed to handle customer.subscription.updated", "error", err)
			http.Error(w, "Failed to handle event", http.StatusInternalServerError)
			return
		}

	case "customer.subscription.deleted":
		var sub stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &sub); err != nil {
			rlog.Error("failed to parse customer.subscription.deleted", "error", err)
			http.Error(w, "Failed to parse event", http.StatusBadRequest)
			return
		}
		if err := handleSubscriptionDeleted(req.Context(), &sub); err != nil {
			rlog.Error("failed to handle customer.subscription.deleted", "error", err)
			http.Error(w, "Failed to handle event", http.StatusInternalServerError)
			return
		}

	case "invoice.paid":
		var inv stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &inv); err != nil {
			rlog.Error("failed to parse invoice.paid", "error", err)
			http.Error(w, "Failed to parse event", http.StatusBadRequest)
			return
		}
		if err := handleInvoicePaid(req.Context(), &inv); err != nil {
			rlog.Error("failed to handle invoice.paid", "error", err)
			http.Error(w, "Failed to handle event", http.StatusInternalServerError)
			return
		}

	case "invoice.payment_failed":
		var inv stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &inv); err != nil {
			rlog.Error("failed to parse invoice.payment_failed", "error", err)
			http.Error(w, "Failed to parse event", http.StatusBadRequest)
			return
		}
		if err := handleInvoicePaymentFailed(req.Context(), &inv); err != nil {
			rlog.Error("failed to handle invoice.payment_failed", "error", err)
			http.Error(w, "Failed to handle event", http.StatusInternalServerError)
			return
		}

	case "invoice.created":
		var inv stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &inv); err != nil {
			rlog.Error("failed to parse invoice.created", "error", err)
			http.Error(w, "Failed to parse event", http.StatusBadRequest)
			return
		}
		if err := handleInvoiceCreated(req.Context(), &inv); err != nil {
			rlog.Error("failed to handle invoice.created", "error", err)
			http.Error(w, "Failed to handle event", http.StatusInternalServerError)
			return
		}

	case "customer.subscription.trial_will_end":
		var sub stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &sub); err != nil {
			rlog.Error("failed to parse customer.subscription.trial_will_end", "error", err)
			http.Error(w, "Failed to parse event", http.StatusBadRequest)
			return
		}
		if err := handleSubscriptionTrialWillEnd(req.Context(), &sub); err != nil {
			rlog.Error("failed to handle customer.subscription.trial_will_end", "error", err)
			http.Error(w, "Failed to handle event", http.StatusInternalServerError)
			return
		}

	case "customer.deleted":
		var customer stripe.Customer
		if err := json.Unmarshal(event.Data.Raw, &customer); err != nil {
			rlog.Error("failed to parse customer.deleted", "error", err)
			http.Error(w, "Failed to parse event", http.StatusBadRequest)
			return
		}
		if err := handleCustomerDeleted(req.Context(), &customer); err != nil {
			rlog.Error("failed to handle customer.deleted", "error", err)
			http.Error(w, "Failed to handle event", http.StatusInternalServerError)
			return
		}

	case "charge.refunded":
		var charge stripe.Charge
		if err := json.Unmarshal(event.Data.Raw, &charge); err != nil {
			rlog.Error("failed to parse charge.refunded", "error", err)
			http.Error(w, "Failed to parse event", http.StatusBadRequest)
			return
		}
		if err := handleChargeRefunded(req.Context(), &charge); err != nil {
			rlog.Error("failed to handle charge.refunded", "error", err)
			http.Error(w, "Failed to handle event", http.StatusInternalServerError)
			return
		}

	default:
		rlog.Info("unhandled webhook event", "type", event.Type)
	}

	w.WriteHeader(http.StatusOK)
}

// handleStripeEvent handles stripe event
func handleStripeEvent(ctx context.Context, stripeEventID, eventType string, payload []byte) error {

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	eventID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO stripe_events (id, stripe_event_id, event_type, payload, processed, created_at, updated_at)
		VALUES ($1, $2, $3, $4, true, $5, $6)
		ON CONFLICT (stripe_event_id) DO UPDATE SET processed = true, event_type = $3, payload = $4, updated_at = $6`,
		eventID, stripeEventID, eventType, payload, time.Now(), time.Now())
	if err != nil {
		return fmt.Errorf("failed to insert stripe event: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	return nil
}

// handleCheckoutSessionCompleted handles checkout.session.completed event
func handleCheckoutSessionCompleted(ctx context.Context, checkoutSession *stripe.CheckoutSession) error {

	if checkoutSession.Mode != stripe.CheckoutSessionModeSubscription || checkoutSession.Subscription == nil {
		rlog.Info("ignoring non-subscription checkout session", "session_id", checkoutSession.ID)
		return nil
	}

	rlog.Info("handling subscription checkout session", "checkout_session", checkoutSession)

	// Fetch the subscription details
	subscription, err := stripeClient.V1Subscriptions.Retrieve(ctx, checkoutSession.Subscription.ID, nil)
	if err != nil {
		return fmt.Errorf("failed to fetch subscription: %w", err)
	}

	rlog.Info("handling subscription checkout session", "subscription", subscription)

	if len(subscription.Items.Data) == 0 {
		return fmt.Errorf("no subscription items found")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	var planID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM plans WHERE price_id = $1`, subscription.Items.Data[0].Price.ID).Scan(&planID)
	if err != nil {
		return fmt.Errorf("failed to fetch plan: %w", err)
	}

	organizationID, ok := subscription.Metadata["organization_id"]
	if !ok {
		return fmt.Errorf("organization_id not found in metadata")
	}

	subID := uuid.New().String()

	var trialStart, trialEnd *time.Time
	if subscription.Status == stripe.SubscriptionStatusTrialing {
		ts := time.Unix(subscription.TrialStart, 0)
		te := time.Unix(subscription.TrialEnd, 0)
		trialStart = &ts
		trialEnd = &te
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO subscriptions (id, organization_id, plan_id, stripe_subscription_id, stripe_customer_id, status, period_start, period_end,
		                           cancel_at_period_end, canceled_at, cancel_reason, trial_start, trial_end, seats, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
		subID, organizationID, planID, subscription.ID, subscription.Customer.ID, subscription.Status, time.Unix(subscription.Items.Data[0].CurrentPeriodStart, 0), time.Unix(subscription.Items.Data[0].CurrentPeriodEnd, 0),
		false, nil, nil, trialStart, trialEnd, subscription.Items.Data[0].Quantity, subscription.Metadata, time.Now(), time.Now())
	if err != nil {
		return fmt.Errorf("failed to insert subscription: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	return nil
}

// handleSubscriptionCreated handles customer.subscription.created event
func handleSubscriptionCreated(ctx context.Context, sub *stripe.Subscription) error {

	// Add nil check before accessing subscription items
	if len(sub.Items.Data) == 0 {
		rlog.Warn("subscription has no items, skipping creation")
		return fmt.Errorf("subscription has no items")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET status = $1, period_start = $2, period_end = $3, seats = $4, updated_at = $5
		WHERE stripe_subscription_id = $6`, sub.Status, time.Unix(sub.Items.Data[0].CurrentPeriodStart, 0), time.Unix(sub.Items.Data[0].CurrentPeriodEnd, 0), sub.Items.Data[0].Quantity, time.Now(), sub.ID)
	if err != nil && err != sqldb.ErrNoRows {
		return fmt.Errorf("failed to update subscription: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	return nil
}

// handleSubscriptionUpdated handles customer.subscription.updated event
func handleSubscriptionUpdated(ctx context.Context, sub *stripe.Subscription) error {

	// Add nil check before accessing subscription items
	if len(sub.Items.Data) == 0 {
		rlog.Warn("subscription has no items, skipping update", "subscription_id", sub.ID)
		// Handle gracefully - maybe subscription was cancelled
		return nil
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	var planID string
	if len(sub.Items.Data) > 0 {
		err = tx.QueryRow(ctx, `SELECT id FROM plans WHERE price_id = $1`, sub.Items.Data[0].Price.ID).Scan(&planID)
		if err == nil {
			_, err = tx.Exec(ctx, `UPDATE subscriptions SET plan_id = $1 WHERE stripe_subscription_id = $2`, planID, sub.ID)
			if err != nil {
				return fmt.Errorf("failed to update plan_id: %w", err)
			}
		}
	}

	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET status = $1, period_start = $2, period_end = $3, cancel_at_period_end = $4, seats = $5, updated_at = $6 WHERE stripe_subscription_id = $7`,
		sub.Status, time.Unix(sub.Items.Data[0].CurrentPeriodStart, 0), time.Unix(sub.Items.Data[0].CurrentPeriodEnd, 0), sub.CancelAtPeriodEnd, sub.Items.Data[0].Quantity, time.Now(), sub.ID)
	if err != nil {
		return fmt.Errorf("failed to update subscription: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	return nil
}

// handleSubscriptionDeleted handles customer.subscription.deleted event
func handleSubscriptionDeleted(ctx context.Context, sub *stripe.Subscription) error {

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET status = 'canceled', canceled_at = $1, updated_at = $2 WHERE stripe_subscription_id = $3`,
		time.Now(), time.Now(), sub.ID)
	if err != nil {
		return fmt.Errorf("failed to update subscription: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	return nil
}

// handleInvoiceCreated handles invoice.created event
func handleInvoiceCreated(ctx context.Context, inv *stripe.Invoice) error {

	// Add nil check for subscription details
	if inv.Parent == nil || inv.Parent.SubscriptionDetails == nil || inv.Parent.SubscriptionDetails.Subscription == nil {
		rlog.Warn("invoice has no subscription details, skipping", "invoice_id", inv.ID)
		return nil
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	sub, err := stripeClient.V1Subscriptions.Retrieve(ctx, inv.Parent.SubscriptionDetails.Subscription.ID, nil)
	if err != nil {
		return fmt.Errorf("failed to fetch subscription: %w", err)
	}

	organizationID, ok := sub.Metadata["organization_id"]
	if !ok {
		return fmt.Errorf("organization_id not found in metadata")
	}

	invoiceID := uuid.New().String()
	var subscriptionID *string
	if inv.Parent.SubscriptionDetails.Subscription != nil {
		var subID string
		err = tx.QueryRow(ctx, `SELECT id FROM subscriptions WHERE stripe_subscription_id = $1`, inv.Parent.SubscriptionDetails.Subscription.ID).Scan(&subID)
		if err == nil {
			subscriptionID = &subID
		} else if err != sqldb.ErrNoRows {
			return fmt.Errorf("failed to fetch subscription ID: %w", err)
		}
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO invoices (id, organization_id, subscription_id, stripe_invoice_id, amount_due, amount_paid, amount_remaining, currency, status, invoice_pdf, hosted_invoice_url, due_date, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
		invoiceID, organizationID, subscriptionID, inv.ID, inv.AmountDue, inv.AmountPaid, inv.AmountRemaining, string(inv.Currency), string(inv.Status), inv.InvoicePDF, inv.HostedInvoiceURL, time.Unix(inv.DueDate, 0), time.Now(), time.Now())
	if err != nil {
		return fmt.Errorf("failed to insert invoice: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	return nil
}

// handleInvoicePaid handles invoice.paid event
func handleInvoicePaid(ctx context.Context, inv *stripe.Invoice) error {

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		UPDATE invoices SET status = 'paid', amount_paid = $1, amount_remaining = $2, paid_at = $3, updated_at = $4 WHERE stripe_invoice_id = $5`,
		inv.AmountPaid, inv.AmountRemaining, time.Unix(inv.StatusTransitions.PaidAt, 0), time.Now(), inv.ID)
	if err != nil {
		return fmt.Errorf("failed to update invoice: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	return nil
}

// handleInvoicePaymentFailed handles invoice.payment_failed event
func handleInvoicePaymentFailed(ctx context.Context, inv *stripe.Invoice) error {

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		UPDATE invoices SET status = 'uncollectible', updated_at = $1 WHERE stripe_invoice_id = $2`, time.Now(), inv.ID)
	if err != nil {
		return fmt.Errorf("failed to update invoice: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	return nil
}

// handleSubscriptionTrialWillEnd handles customer.subscription.trial_will_end event
func handleSubscriptionTrialWillEnd(ctx context.Context, subscription *stripe.Subscription) error {
	// Send notification or email about trial ending
	// For example, publish to notifications
	_, err := topics.NotificationEventTopic.Publish(ctx, &events.NotificationEvent{
		BaseEvent: events.BaseEvent{},
		NotificationRequested: &events.NotificationRequestedPayload{
			NotificationID: uuid.NewString(),
		},
	})
	if err != nil {
		rlog.Error("failed to publish trial ending notification", "error", err)
	}
	return nil
}

// handleCustomerDeleted handles customer.deleted event
func handleCustomerDeleted(ctx context.Context, customer *stripe.Customer) error {
	rlog.Info("handling customer.deleted event", "customer_id", customer.ID)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	// Find organization by stripe_customer_id and clear it
	_, err = tx.Exec(ctx, `
		UPDATE organizations SET stripe_customer_id = NULL, updated_at = $1
		WHERE stripe_customer_id = $2`, time.Now(), customer.ID)
	if err != nil {
		return fmt.Errorf("failed to clear stripe_customer_id: %w", err)
	}

	rlog.Info("cleared stripe_customer_id for organization", "stripe_customer_id", customer.ID)

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	return nil
}

// handleChargeRefunded handles charge.refunded event
func handleChargeRefunded(ctx context.Context, charge *stripe.Charge) error {
	rlog.Info("handling charge.refunded event", "charge_id", charge.ID, "amount", charge.AmountRefunded)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	// Update payment status to refunded
	_, err = tx.Exec(ctx, `
		UPDATE payments SET status = 'refunded', updated_at = $1
		WHERE stripe_payment_intent_id = $2`, time.Now(), charge.PaymentIntent)
	if err != nil {
		return fmt.Errorf("failed to update payment status: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	rlog.Info("payment marked as refunded", "payment_intent", charge.PaymentIntent, "amount", charge.AmountRefunded)
	return nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/pause
func PauseSubscription(ctx context.Context, organizationId string, req *dto.PauseSubscriptionRequest) (*dto.PauseSubscriptionResponse, error) {

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to verify membership"}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can pause subscriptions"}
	}

	var sub entities.Subscription
	var subscriptionStatus string
	err = tx.QueryRow(ctx, `
		SELECT id, stripe_subscription_id, status, is_paused FROM subscriptions 
		WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(
		&sub.Id, &sub.StripeSubscriptionId, &subscriptionStatus, &sub.IsPaused)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch subscription"}
	}

	if subscriptionStatus == "canceled" {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "cannot pause a canceled subscription"}
	}

	if sub.IsPaused {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "subscription is already paused"}
	}

	now := time.Now()
	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET is_paused = true, paused_at = $1, pause_reason = $2, updated_at = $3 
		WHERE id = $4`, now, req.Reason, now, sub.Id)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to pause subscription"}
	}

	sub.IsPaused = true
	sub.PausedAt = &now

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
	}

	// Publish paused event with independent context to prevent cancellation
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		if err := publishSubscriptionPaused(ctx, &sub, req.Reason); err != nil {
			rlog.Error("failed to publish subscription paused event", "error", err)
		}
	}()

	return &dto.PauseSubscriptionResponse{
		Code:    200,
		Message: "subscription paused successfully",
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/resume
func ResumeSubscription(ctx context.Context, organizationId string, req *dto.ResumeSubscriptionRequest) (*dto.ResumeSubscriptionResponse, error) {

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to verify membership"}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can resume subscriptions"}
	}

	var sub entities.Subscription
	var subscriptionStatus string
	err = tx.QueryRow(ctx, `
		SELECT id, stripe_subscription_id, status, is_paused FROM subscriptions 
		WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(
		&sub.Id, &sub.StripeSubscriptionId, &subscriptionStatus, &sub.IsPaused)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch subscription"}
	}

	if subscriptionStatus == "canceled" {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "cannot resume a canceled subscription"}
	}

	if !sub.IsPaused {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "subscription is not paused"}
	}

	now := time.Now()
	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET is_paused = false, resumed_at = $1, updated_at = $2 
		WHERE id = $3`, now, now, sub.Id)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to resume subscription"}
	}

	sub.IsPaused = false
	sub.ResumedAt = &now

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
	}

	// Publish resumed event with independent context to prevent cancellation
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		if err := publishSubscriptionResumed(ctx, &sub); err != nil {
			rlog.Error("failed to publish subscription resumed event", "error", err)
		}
	}()

	return &dto.ResumeSubscriptionResponse{
		Code:    200,
		Message: "subscription resumed successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/usage
func GetUsage(ctx context.Context, organizationId string) (*dto.GetUsageResponse, error) {

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to verify membership"}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can view usage"}
	}

	// Get subscription with plan details
	var sub entities.Subscription
	var planName string
	var planID string
	err = tx.QueryRow(ctx, `
		SELECT s.id, s.organization_id, s.plan_id, s.seats, s.status, s.period_start, s.period_end, s.is_paused, p.name
		FROM subscriptions s
		JOIN plans p ON p.id = s.plan_id
		WHERE s.organization_id = $1 AND s.deleted_at IS NULL
		ORDER BY s.created_at DESC LIMIT 1`, organizationId).Scan(
		&sub.Id, &sub.OrganizationId, &planID, &sub.Seats, &sub.Status, &sub.PeriodStart, &sub.PeriodEnd, &sub.IsPaused, &planName)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch subscription"}
	}

	// Calculate current billing period
	now := time.Now()
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
	periodEnd := periodStart.AddDate(0, 1, -1)

	// Get feature limits from plan
	featureRows, err := tx.Query(ctx, `
		SELECT feature_key, value_type, int_value, is_hard_limit
		FROM plan_features 
		WHERE plan_id = $1`, planID)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch plan features"}
	}
	defer featureRows.Close()

	// Get usage metrics
	usageRows, err := tx.Query(ctx, `
		SELECT metric_key, value 
		FROM usage_metrics 
		WHERE organization_id = $1 AND period_start = $2`, organizationId, periodStart)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch usage metrics"}
	}
	defer usageRows.Close()

	usageMap := make(map[string]int)
	for usageRows.Next() {
		var metricKey string
		var value int
		if err := usageRows.Scan(&metricKey, &value); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: "failed to scan usage metric"}
		}
		usageMap[metricKey] = value
	}

	var usageMetrics []dto.UsageMetric
	for featureRows.Next() {
		var featureKey string
		var valueType string
		var intValue sql.NullInt64
		var isHardLimit bool
		if err := featureRows.Scan(&featureKey, &valueType, &intValue, &isHardLimit); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: "failed to scan feature"}
		}

		metric := dto.UsageMetric{
			MetricKey:   featureKey,
			Value:       usageMap[featureKey],
			PeriodStart: periodStart.Format(time.RFC3339),
			PeriodEnd:   periodEnd.Format(time.RFC3339),
		}

		if valueType == "int" && intValue.Valid {
			if intValue.Int64 == 0 {
				metric.IsUnlimited = true
			} else {
				limit := int(intValue.Int64)
				metric.LimitValue = &limit
			}
		} else {
			metric.IsUnlimited = true
		}

		usageMetrics = append(usageMetrics, metric)
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
	}

	return &dto.GetUsageResponse{
		Code:        200,
		Message:     "usage retrieved successfully",
		Usage:       usageMetrics,
		Seats:       sub.Seats,
		PlanName:    planName,
		PeriodStart: periodStart.Format(time.RFC3339),
		PeriodEnd:   periodEnd.Format(time.RFC3339),
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/features/:featureKey
func GetFeature(ctx context.Context, organizationId, featureKey string) (*dto.GetFeatureResponse, error) {

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to verify membership"}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can view feature limits"}
	}

	// Get subscription plan ID
	var planID string
	err = tx.QueryRow(ctx, `
		SELECT plan_id FROM subscriptions 
		WHERE organization_id = $1 AND status IN ('active', 'trialing') AND deleted_at IS NULL
		ORDER BY created_at DESC LIMIT 1`, organizationId).Scan(&planID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "no active subscription found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch subscription"}
	}

	// Get feature limit
	var feature dto.PlanFeatureInfo
	err = tx.QueryRow(ctx, `
		SELECT feature_key, value_type, int_value, bool_value, is_hard_limit
		FROM plan_features 
		WHERE plan_id = $1 AND feature_key = $2`, planID, featureKey).Scan(
		&feature.FeatureKey, &feature.ValueType, &feature.IntValue, &feature.BoolValue, &feature.IsHardLimit)
	if err != nil {
		if err == sqldb.ErrNoRows {
			// Feature not found means unlimited
			return &dto.GetFeatureResponse{
				Code:    200,
				Message: "feature limit retrieved (unlimited)",
				Feature: &dto.FeatureLimit{
					FeatureKey:   featureKey,
					IsUnlimited:  true,
					IsHardLimit:  false,
					ValueType:    "int",
					CurrentUsage: 0,
				},
			}, nil
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch feature"}
	}

	// Get current usage
	currentUsage := getFeatureUsage(ctx, tx, organizationId, featureKey)

	// Build result
	result := &dto.FeatureLimit{
		FeatureKey:  featureKey,
		IsHardLimit: feature.IsHardLimit,
		ValueType:   feature.ValueType,
	}

	if feature.ValueType == "int" && feature.IntValue != nil {
		if *feature.IntValue == 0 {
			result.IsUnlimited = true
		} else {
			result.LimitValue = feature.IntValue
		}
	}

	result.CurrentUsage = currentUsage

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
	}

	return &dto.GetFeatureResponse{
		Code:    200,
		Message: "feature limit retrieved successfully",
		Feature: result,
	}, nil
}

// getFeatureUsage returns the current usage for a feature key
func getFeatureUsage(ctx context.Context, tx *sqldb.Tx, organizationId, featureKey string) int {
	var count int

	switch featureKey {
	case "bookings_per_month":
		periodStart := time.Date(time.Now().Year(), time.Now().Month(), 1, 0, 0, 0, 0, time.UTC)
		err := tx.QueryRow(ctx, `
			SELECT COALESCE(value, 0) FROM usage_metrics 
			WHERE organization_id = $1 AND metric_key = 'bookings_per_month' AND period_start = $2`,
			organizationId, periodStart).Scan(&count)
		if err != nil && err != sqldb.ErrNoRows {
			rlog.Error("failed to get bookings usage", "error", err)
		}
	case "staff_members":
		err := tx.QueryRow(ctx, `
			SELECT COUNT(*) FROM members WHERE organization_id = $1 AND deleted_at IS NULL`,
			organizationId).Scan(&count)
		if err != nil {
			rlog.Error("failed to get staff count", "error", err)
		}
	case "services":
		err := tx.QueryRow(ctx, `
			SELECT COUNT(*) FROM services WHERE organization_id = $1 AND deleted_at IS NULL`,
			organizationId).Scan(&count)
		if err != nil {
			rlog.Error("failed to get services count", "error", err)
		}
	case "locations":
		err := tx.QueryRow(ctx, `
			SELECT COUNT(*) FROM locations WHERE organization_id = $1 AND deleted_at IS NULL`,
			organizationId).Scan(&count)
		if err != nil {
			rlog.Error("failed to get locations count", "error", err)
		}
	}

	return count
}

//encore:api auth method=GET path=/organizations/:organizationId/subscriptions/history
func GetSubscriptionHistory(ctx context.Context, organizationId string, req *shared.PageRequest) (*dto.GetSubscriptionHistoryResponse, error) {

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	req.Normalize()
	pageSize := req.Limit
	offset := req.Offset()

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to begin transaction"}
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "user is not a member of the organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to verify membership"}
	}
	if role != "admin" && role != "owner" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only admins or owners can view history"}
	}

	// Get subscription ID
	var subscriptionID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM subscriptions 
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC LIMIT 1`, organizationId).Scan(&subscriptionID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch subscription"}
	}

	// Get change history
	rows, err := tx.Query(ctx, `
		SELECT id, change_type, field_changed, old_value, new_value, reason, changed_by, created_at
		FROM subscription_changes
		WHERE subscription_id = $1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3`, subscriptionID, pageSize, offset)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to fetch history"}
	}
	defer rows.Close()

	var changes []dto.SubscriptionChange
	for rows.Next() {
		var change dto.SubscriptionChange
		var changedBy sql.NullString
		if err := rows.Scan(&change.ID, &change.ChangeType, &change.FieldChanged, &change.OldValue, &change.NewValue, &change.Reason, &changedBy, &change.CreatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: "failed to scan change"}
		}
		change.ChangedBy = changedBy.String
		changes = append(changes, change)
	}

	// Get total count
	var total int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM subscription_changes WHERE subscription_id = $1`, subscriptionID).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to count changes"}
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: "failed to commit transaction"}
	}

	return &dto.GetSubscriptionHistoryResponse{
		Code:         200,
		Message:      "history retrieved successfully",
		Changes:      changes,
		PageResponse: req.BuildResponse(total),
	}, nil
}

//encore:api public method=GET path=/health
func HealthCheck(ctx context.Context) (*struct {
	Status string `json:"status"`
}, error) {
	return &struct {
		Status string `json:"status"`
	}{Status: "ok"}, nil
}

//encore:api public method=GET path=/health/ready
func ReadinessCheck(ctx context.Context) (*struct {
	Status string `json:"status"`
}, error) {
	// Check database connectivity
	if err := databaseManager.QueryRow(ctx, `SELECT 1`).Err(); err != nil {
		rlog.Error("database not ready", "error", err)
		return nil, &errs.Error{Code: errs.Internal, Message: "database not ready"}
	}
	return &struct {
		Status string `json:"status"`
	}{Status: "ready"}, nil
}
