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
	"github.com/stripe/stripe-go/v83"
	bpsession "github.com/stripe/stripe-go/v83/billingportal/session"
	"github.com/stripe/stripe-go/v83/checkout/session"
	"github.com/stripe/stripe-go/v83/customer"
	"github.com/stripe/stripe-go/v83/refund"
	"github.com/stripe/stripe-go/v83/subscription"
	subs "github.com/stripe/stripe-go/v83/subscription"
	"github.com/stripe/stripe-go/v83/webhook"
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

// ensureWebhookIdempotence checks if the webhook event has already been processed
func ensureWebhookIdempotence(ctx context.Context, eventID string) error {
	if _, err := WebhookEvents.Get(ctx, eventID); err == nil {
		return errors.New("webhook event already processed")
	}
	return WebhookEvents.Set(ctx, eventID, "processed")
}

//encore:api auth method=GET path=/plans
func GetPlans(ctx context.Context) (*dto.GetPlansResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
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
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user has access (e.g., member of an organization)
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1`, userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify user: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of any organization")
	}

	rows, err := tx.Query(ctx, `
		SELECT id, product_id, price_id, name, description, price, currency, interval, interval_count,
		       features, free_trial_days, is_active, is_popular, sort_order, created_at, updated_at
		FROM plans WHERE deleted_at IS NULL ORDER BY sort_order`)
	if err != nil {
		return nil, errors.New("failed to fetch plans: " + err.Error())
	}
	defer rows.Close()

	var plans []*entities.Plan
	for rows.Next() {
		var plan entities.Plan
		err = rows.Scan(
			&plan.Id, &plan.ProductId, &plan.PriceId, &plan.Name, &plan.Description, &plan.Price, &plan.Currency,
			&plan.Interval, &plan.IntervalCount, &plan.Features, &plan.FreeTrialDays, &plan.IsActive, &plan.IsPopular,
			&plan.SortOrder, &plan.CreatedAt, &plan.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan plan: " + err.Error())
		}
		plans = append(plans, &plan)
	}

	// Cache the plans
	err = Plans.Set(ctx, "all_plans", PlanList{Plans: plans})
	if err != nil {
		rlog.Error("failed to cache plans", "error", err)
	}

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
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify super_admin role (assuming only super_admins can create plans)
	var userRole string
	err = tx.QueryRow(ctx, `SELECT role FROM users WHERE id = $1`, userID).Scan(&userRole)
	if err != nil {
		return nil, errors.New("failed to fetch user role: " + err.Error())
	}
	if userRole != "super_admin" {
		return nil, errors.New("only super admins can create plans")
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
		return nil, errors.New("failed to create plan: " + err.Error())
	}

	// Invalidate cache
	Plans.Delete(ctx, "all_plans")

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
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var activeOrgID string
	err = tx.QueryRow(ctx, `
		SELECT active_organization_id FROM sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, userID).Scan(&activeOrgID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no active session or organization found")
		}
		return nil, errors.New("failed to fetch active organization: " + err.Error())
	}

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`, userID, activeOrgID).Scan(&role)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can view subscription")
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
			return nil, errors.New("no subscription found")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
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
		return nil, errors.New("invalid request: " + err.Error())
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can create checkout sessions")
	}

	var plan entities.Plan
	err = tx.QueryRow(ctx, `
		SELECT id, product_id, price_id, name, features, free_trial_days
		FROM plans WHERE id = $1 AND deleted_at IS NULL`, req.PlanId).Scan(
		&plan.Id, &plan.ProductId, &plan.PriceId, &plan.Name, &plan.Features, &plan.FreeTrialDays)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("plan not found")
		}
		return nil, errors.New("failed to fetch plan: " + err.Error())
	}

	var memberCount int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&memberCount)
	if err != nil {
		return nil, errors.New("failed to count members: " + err.Error())
	}
	if req.Seats < memberCount {
		return nil, errors.New("seats must be at least the number of members")
	}

	var stripeCustomerId string
	err = tx.QueryRow(ctx, `
		SELECT stripe_customer_id FROM organizations WHERE id = $1 AND deleted_at IS NULL`, organizationId).Scan(&stripeCustomerId)
	if err != nil {
		return nil, errors.New("failed to fetch organization: " + err.Error())
	}

	if stripeCustomerId == "" {
		var email, name string
		err = tx.QueryRow(ctx, `
			SELECT email, name FROM users WHERE id = $1`, userID).Scan(&email, &name)
		if err != nil {
			return nil, errors.New("failed to fetch user: " + err.Error())
		}

		customerParams := &stripe.CustomerParams{
			Email: stripe.String(email),
			Name:  stripe.String(name),
			Metadata: map[string]string{
				"organization_id": organizationId,
			},
		}
		cust, err := customer.New(customerParams)
		if err != nil {
			return nil, errors.New("failed to create Stripe customer: " + err.Error())
		}
		stripeCustomerId = cust.ID

		_, err = tx.Exec(ctx, `
			UPDATE organizations SET stripe_customer_id = $1, updated_at = $2 WHERE id = $3`, stripeCustomerId, time.Now(), organizationId)
		if err != nil {
			return nil, errors.New("failed to update organization: " + err.Error())
		}
	}

	checkoutParams := &stripe.CheckoutSessionParams{
		Customer: stripe.String(stripeCustomerId),
		Mode:     stripe.String(string(stripe.CheckoutSessionModeSubscription)),
		PaymentMethodTypes: stripe.StringSlice([]string{
			"card",
		}),
		LineItems: []*stripe.CheckoutSessionLineItemParams{
			{
				Price:    stripe.String(plan.PriceId),
				Quantity: stripe.Int64(int64(req.Seats)),
			},
		},
		SuccessURL: stripe.String(req.SuccessURL),
		CancelURL:  stripe.String(req.CancelURL),
		SubscriptionData: &stripe.CheckoutSessionSubscriptionDataParams{
			Metadata: map[string]string{
				"organization_id": organizationId,
			},
		},
	}
	if plan.FreeTrialDays > 0 {
		checkoutParams.SubscriptionData.TrialPeriodDays = stripe.Int64(int64(plan.FreeTrialDays))
	}

	checkoutSession, err := session.New(checkoutParams)
	if err != nil {
		return nil, errors.New("failed to create checkout session: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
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
		return nil, errors.New("invalid request: " + err.Error())
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can create customer portal sessions")
	}

	var stripeCustomerId string
	err = tx.QueryRow(ctx, `
		SELECT stripe_customer_id FROM organizations WHERE id = $1 AND deleted_at IS NULL`, organizationId).Scan(&stripeCustomerId)
	if err != nil {
		return nil, errors.New("failed to fetch organization: " + err.Error())
	}
	if stripeCustomerId == "" {
		return nil, errors.New("organization has no Stripe customer ID")
	}

	portalParams := &stripe.BillingPortalSessionParams{
		Customer:  stripe.String(stripeCustomerId),
		ReturnURL: stripe.String(req.ReturnURL),
	}

	portalSession, err := bpsession.New(portalParams)
	if err != nil {
		return nil, errors.New("failed to create customer portal session: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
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
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can request refunds")
	}

	var paymentId string
	err = tx.QueryRow(ctx, `
		SELECT id FROM payments WHERE organization_id = $1 AND stripe_payment_intent_id = $2 AND deleted_at IS NULL`, organizationId, req.PaymentIntentId).Scan(&paymentId)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("payment not found")
		}
		return nil, errors.New("failed to fetch payment: " + err.Error())
	}

	refundParams := &stripe.RefundParams{
		PaymentIntent: stripe.String(req.PaymentIntentId),
		Amount:        stripe.Int64(req.Amount),
		Reason:        stripe.String(req.Reason),
	}

	stripeRefund, err := refund.New(refundParams)
	if err != nil {
		return nil, errors.New("failed to create refund: " + err.Error())
	}

	refundID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO refunds (id, payment_id, stripe_refund_id, amount, currency, reason, description, status, failure_reason, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		refundID, paymentId, stripeRefund.ID, stripeRefund.Amount, string(stripeRefund.Currency), string(stripeRefund.Reason), req.Description, string(stripeRefund.Status), stripeRefund.FailureReason, nil, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to insert refund: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.RefundResponse{
		Code:    200,
		Message: "refund created successfully",
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions
func UpdateSubscription(ctx context.Context, organizationId string, req *dto.UpdateSubscriptionRequest) (*dto.UpdateSubscriptionResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can update subscriptions")
	}

	var subscription entities.Subscription
	err = tx.QueryRow(ctx, `
		SELECT id, stripe_subscription_id, seats FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(
		&subscription.Id, &subscription.StripeSubscriptionId, &subscription.Seats)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("subscription not found")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	var newPlanPriceId string
	if req.PlanId != "" {
		err = tx.QueryRow(ctx, `
			SELECT price_id FROM plans WHERE id = $1 AND deleted_at IS NULL`, req.PlanId).Scan(&newPlanPriceId)
		if err != nil {
			if err == sqldb.ErrNoRows {
				return nil, errors.New("plan not found")
			}
			return nil, errors.New("failed to fetch plan: " + err.Error())
		}
	}

	var memberCount int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&memberCount)
	if err != nil {
		return nil, errors.New("failed to count members: " + err.Error())
	}
	if req.Seats < int64(memberCount) {
		return nil, errors.New("seats must be at least the number of members")
	}

	stripeSub, err := subs.Get(subscription.StripeSubscriptionId, nil)
	if err != nil {
		return nil, errors.New("failed to fetch subscription from Stripe: " + err.Error())
	}

	updateParams := &stripe.SubscriptionParams{
		CancelAtPeriodEnd: stripe.Bool(false),
		Items: []*stripe.SubscriptionItemsParams{
			{
				ID:       stripe.String(stripeSub.Items.Data[0].ID),
				Quantity: stripe.Int64(req.Seats),
			},
		},
	}
	if newPlanPriceId != "" {
		updateParams.Items[0].Price = stripe.String(newPlanPriceId)
	}

	_, err = subs.Update(subscription.StripeSubscriptionId, updateParams)
	if err != nil {
		return nil, errors.New("failed to update subscription in Stripe: " + err.Error())
	}

	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET seats = $1, updated_at = $2 WHERE id = $3`, req.Seats, time.Now(), subscription.Id)
	if err != nil {
		return nil, errors.New("failed to update subscription: " + err.Error())
	}

	if req.PlanId != "" {
		_, err = tx.Exec(ctx, `
			UPDATE subscriptions SET plan_id = $1, updated_at = $2 WHERE id = $3`, req.PlanId, time.Now(), subscription.Id)
		if err != nil {
			return nil, errors.New("failed to update plan: " + err.Error())
		}
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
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
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can cancel subscriptions")
	}

	var stripeSubId string
	err = tx.QueryRow(ctx, `
		SELECT stripe_subscription_id FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&stripeSubId)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("subscription not found")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	_, err = subscription.Cancel(stripeSubId, nil)
	if err != nil {
		return nil, errors.New("failed to cancel subscription in Stripe: " + err.Error())
	}

	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET status = 'canceled', canceled_at = $1, updated_at = $2 WHERE organization_id = $3`, time.Now(), time.Now(), organizationId)
	if err != nil {
		return nil, errors.New("failed to update subscription: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CancelSubscriptionResponse{
		Code:    200,
		Message: "subscription canceled successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/invoices
func GetInvoices(ctx context.Context, organizationId string) (*dto.GetInvoicesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can view invoices")
	}

	rows, err := tx.Query(ctx, `
		SELECT id, organization_id, subscription_id, stripe_invoice_id, amount_due, amount_paid, amount_remaining, currency, status, invoice_pdf, hosted_invoice_url, due_date, paid_at, created_at, updated_at
		FROM invoices WHERE organization_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`, organizationId)
	if err != nil {
		return nil, errors.New("failed to fetch invoices: " + err.Error())
	}
	defer rows.Close()

	var invoices []*entities.Invoice
	for rows.Next() {
		var invoice entities.Invoice
		err = rows.Scan(
			&invoice.Id, &invoice.OrganizationId, &invoice.SubscriptionId, &invoice.StripeInvoiceId, &invoice.AmountDue, &invoice.AmountPaid, &invoice.AmountRemaining, &invoice.Currency, &invoice.Status, &invoice.InvoicePdf, &invoice.HostedInvoiceUrl, &invoice.DueDate, &invoice.PaidAt, &invoice.CreatedAt, &invoice.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan invoice: " + err.Error())
		}
		invoices = append(invoices, &invoice)
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.GetInvoicesResponse{
		Code:     200,
		Message:  "invoices retrieved successfully",
		Invoices: invoices,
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

	default:
		rlog.Info("unhandled webhook event", "type", event.Type)
	}

	w.WriteHeader(http.StatusOK)
}

// handleCheckoutSessionCompleted handles checkout.session.completed event
func handleCheckoutSessionCompleted(ctx context.Context, sess *stripe.CheckoutSession) error {
	if sess.Mode != stripe.CheckoutSessionModeSubscription {
		return nil
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var planId string
	err = tx.QueryRow(ctx, `
		SELECT id FROM plans WHERE price_id = $1`, sess.LineItems.Data[0].Price.ID).Scan(&planId)
	if err != nil {
		return errors.New("failed to fetch plan: " + err.Error())
	}

	organizationId, ok := sess.Metadata["organization_id"]
	if !ok {
		return errors.New("organization_id not found in metadata")
	}

	sub := sess.Subscription
	subId := uuid.New().String()

	var trialStart, trialEnd *time.Time
	if sub.Status == stripe.SubscriptionStatusTrialing {
		ts := time.Unix(sub.TrialStart, 0)
		te := time.Unix(sub.TrialEnd, 0)
		trialStart = &ts
		trialEnd = &te
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO subscriptions (id, organization_id, plan_id, stripe_subscription_id, stripe_customer_id, status, period_start, period_end,
		                           cancel_at_period_end, canceled_at, cancel_reason, trial_start, trial_end, seats, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
		subId, organizationId, planId, sub.ID, sess.Customer.ID, sub.Status, time.Unix(sub.Items.Data[0].CurrentPeriodStart, 0), time.Unix(sub.Items.Data[0].CurrentPeriodEnd, 0),
		false, nil, nil, trialStart, trialEnd, sess.LineItems.Data[0].Quantity, sess.Metadata, time.Now(), time.Now())
	if err != nil {
		return errors.New("failed to insert subscription: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	return nil
}

// handleSubscriptionCreated handles customer.subscription.created event
func handleSubscriptionCreated(ctx context.Context, sub *stripe.Subscription) error {
	// Similar logic as above if needed, but since checkout handles it, perhaps skip or update
	return nil
}

// handleSubscriptionUpdated handles customer.subscription.updated event
func handleSubscriptionUpdated(ctx context.Context, sub *stripe.Subscription) error {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET status = $1, period_start = $2, period_end = $3, cancel_at_period_end = $4, seats = $5, updated_at = $6 WHERE stripe_subscription_id = $7`,
		sub.Status, time.Unix(sub.Items.Data[0].CurrentPeriodStart, 0), time.Unix(sub.Items.Data[0].CurrentPeriodEnd, 0), sub.CancelAtPeriodEnd, sub.Items.Data[0].Quantity, time.Now(), sub.ID)
	if err != nil {
		return errors.New("failed to update subscription: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	return nil
}

// handleSubscriptionDeleted handles customer.subscription.deleted event
func handleSubscriptionDeleted(ctx context.Context, sub *stripe.Subscription) error {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET status = 'canceled', canceled_at = $1, updated_at = $2 WHERE stripe_subscription_id = $3`,
		time.Now(), time.Now(), sub.ID)
	if err != nil {
		return errors.New("failed to update subscription: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	return nil
}

// handleInvoicePaid handles invoice.paid event
func handleInvoicePaid(ctx context.Context, inv *stripe.Invoice) error {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		UPDATE invoices SET status = 'paid', amount_paid = $1, amount_remaining = $2, paid_at = $3, updated_at = $4 WHERE stripe_invoice_id = $5`,
		inv.AmountPaid, inv.AmountRemaining, time.Unix(inv.StatusTransitions.PaidAt, 0), time.Now(), inv.ID)
	if err != nil {
		return errors.New("failed to update invoice: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	return nil
}

// handleInvoicePaymentFailed handles invoice.payment_failed event
func handleInvoicePaymentFailed(ctx context.Context, inv *stripe.Invoice) error {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		UPDATE invoices SET status = 'uncollectible', updated_at = $1 WHERE stripe_invoice_id = $2`, time.Now(), inv.ID)
	if err != nil {
		return errors.New("failed to update invoice: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	return nil
}

// handleSubscriptionTrialWillEnd handles customer.subscription.trial_will_end event
func handleSubscriptionTrialWillEnd(ctx context.Context, sub *stripe.Subscription) error {
	// Send notification or email about trial ending
	// For example, publish to notifications
	_, err := notifications.NotificationEventManager.Publish(ctx, &entities.NotificationEvent{
		Id: uuid.New().String(),
		// Add details for trial ending
	})
	if err != nil {
		rlog.Error("failed to publish trial ending notification", "error", err)
	}
	return nil
}
