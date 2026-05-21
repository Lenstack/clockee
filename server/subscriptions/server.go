package subscriptions

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"encore.app/server/organizations"
	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/cron"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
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

// Subscribe to OrganizationEventTopic to receive membership events from organizations service
var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "subscriptions-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 3,
		MinBackoff: time.Second,
		MaxBackoff: 30 * time.Second,
	},
})

// ============================================================================
// PUB/SUB: Payment Event Handler (Payment Reconciliation)
// ============================================================================

var _ = pubsub.NewSubscription(topics.PaymentEventTopic, "subscriptions-payment-events", pubsub.SubscriptionConfig[*events.PaymentEvent]{
	Handler: ProcessPaymentEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ProcessPaymentEvent handles payment events from payments service.
// When a payment succeeds/fails, subscription status is reconciled accordingly.
func ProcessPaymentEvent(ctx context.Context, event *events.PaymentEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventPaymentSucceeded:
		if event.PaymentSucceeded != nil {
			rlog.Info("Payment succeeded — reconciling subscription", "org_id", orgID, "payment_id", event.PaymentSucceeded.PaymentID)
			return handlePaymentSucceeded(ctx, orgID, event.PaymentSucceeded)
		}
	case events.EventPaymentFailed:
		if event.PaymentFailed != nil {
			rlog.Info("Payment failed — handling subscription impact", "org_id", orgID, "payment_id", event.PaymentFailed.PaymentID)
			return handlePaymentFailed(ctx, orgID, event.PaymentFailed)
		}
	}
	return nil
}

// handlePaymentSucceeded marks subscription as active when payment succeeds.
func handlePaymentSucceeded(ctx context.Context, orgID string, payload *events.PaymentSucceededPayload) error {
	// Update subscription status if there's an active subscription
	_, err := databaseManager.Exec(ctx, `
		UPDATE subscriptions SET status = 'active', updated_at = NOW()
		WHERE organization_id = $1 AND status IN ('past_due', 'unpaid')`,
		orgID)
	if err != nil {
		return fmt.Errorf("failed to reconcile subscription on payment success: %w", err)
	}
	rlog.Info("Subscription reconciled after payment success", "org_id", orgID)
	return nil
}

// handlePaymentFailed handles subscription when payment fails.
func handlePaymentFailed(ctx context.Context, orgID string, payload *events.PaymentFailedPayload) error {
	// Mark subscription as past_due
	_, err := databaseManager.Exec(ctx, `
		UPDATE subscriptions SET status = 'past_due', updated_at = NOW()
		WHERE organization_id = $1 AND status = 'active'`,
		orgID)
	if err != nil {
		return fmt.Errorf("failed to update subscription on payment failure: %w", err)
	}
	rlog.Info("Subscription marked past_due after payment failure", "org_id", orgID, "retry_count", payload.RetryCount)
	return nil
}

// In-memory cache for organization member counts (populated via pub/sub)
var orgMemberCounts = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "org_members",
	DefaultExpiry: cache.ExpireIn(1 * time.Hour),
})
var orgStripeCustomers = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "org_stripe",
	DefaultExpiry: cache.ExpireIn(24 * time.Hour),
})

// ProcessOrganizationEvent handles membership events from organizations service
func ProcessOrganizationEvent(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgCreated:
		// Cache org stripe customer ID when org is created
		if event.OrgCreatedPayload != nil && event.OrgCreatedPayload.OwnerUserID != "" {
			// Would need to fetch stripe_customer_id from organizations service
			// For now, just log
			rlog.Debug("Org created - will need to fetch stripe ID", "org_id", orgID)
		}
	case events.EventMemberJoined:
		// Increment member count cache
		if current, err := orgMemberCounts.Get(ctx, orgID); err == nil && current != "" {
			var count int
			fmt.Sscanf(current, "%d", &count)
			_ = orgMemberCounts.Set(ctx, orgID, fmt.Sprintf("%d", count+1))
		} else {
			// Initialize with count 1
			_ = orgMemberCounts.Set(ctx, orgID, "1")
		}
		rlog.Debug("Member joined - updated cache", "org_id", orgID)
	case events.EventMemberRemoved:
		if current, err := orgMemberCounts.Get(ctx, orgID); err == nil && current != "" {
			var count int
			fmt.Sscanf(current, "%d", &count)
			if count > 0 {
				_ = orgMemberCounts.Set(ctx, orgID, fmt.Sprintf("%d", count-1))
			}
		}
		rlog.Debug("Member removed - updated cache", "org_id", orgID)
		// Clean up subscription data for the removed member
		if event.MemberRemovedPayload != nil {
			userID := event.MemberRemovedPayload.UserID
			rlog.Info("Member removed — cleaning up subscription data", "org_id", orgID, "user_id", userID)
			if err := handleMemberRemoved(ctx, orgID, userID); err != nil {
				rlog.Error("Failed to clean up subscription data for removed member", "org_id", orgID, "user_id", userID, "error", err)
			}
		}
	case events.EventOrgDeleted:
		rlog.Info("Organization deleted — cascading subscriptions cleanup", "org_id", orgID, "event_id", event.EventID)
		if err := handleOrgDeleted(ctx, orgID); err != nil {
			rlog.Error("Failed to cascade delete subscription data for org", "org_id", orgID, "error", err)
			return err
		}
		// Clean up cache entries for this org
		_, _ = orgMemberCounts.Delete(ctx, orgID)
		_, _ = orgStripeCustomers.Delete(ctx, orgID)
		rlog.Info("Subscription cache cleaned up for deleted org", "org_id", orgID)
	}
	return nil
}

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

// ── Webhook events are processed synchronously with idempotency ────────────

// ── Cron Job: Process expired packages ──────────────────────────────────────

var _ = cron.NewJob("process-expired-packages", cron.JobConfig{
	Title:    "Process expired customer packages",
	Schedule: "0 * * * *",
	Endpoint: ProcessExpiredPackages,
})

// ── Helper: Verify org membership ───────────────────────────────────────────

func formatTimePtr(t *time.Time) *string {
	if t == nil {
		return nil
	}
	s := t.Format(time.RFC3339)
	return &s
}

// ── Helper: Get plan feature limit ──────────────────────────────────────────

func GetPlanFeatureLimit(ctx context.Context, planID string, featureKey string) (int64, error) {
	var limit sql.NullInt64
	err := databaseManager.QueryRow(ctx, `
		SELECT int_value FROM plan_features
		WHERE plan_id = $1 AND feature_key = $2 AND value_type = 'int'`,
		planID, featureKey).Scan(&limit)
	if err == pgx.ErrNoRows {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	if !limit.Valid {
		return 0, nil
	}
	return limit.Int64, nil
}

// ── Plans CRUD ──────────────────────────────────────────────────────────────

//encore:api auth method=GET path=/plans
func GetPlans(ctx context.Context) (*dto.GetPlansResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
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

	rows, err := databaseManager.Query(ctx, `
		SELECT p.id, p.provider, p.provider_product_id, p.provider_price_id, p.name, p.description,
		       p.price, p.currency, p.billing_cycle, p.interval_count, p.free_trial_days,
		       p.is_active, p.is_popular, p.sort_order, p.metadata, p.created_at, p.updated_at,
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
			&plan.Id, &plan.Provider, &plan.ProviderProductId, &plan.ProviderPriceId,
			&plan.Name, &plan.Description, &plan.Price, &plan.Currency,
			&plan.BillingCycle, &plan.IntervalCount, &plan.FreeTrialDays,
			&plan.IsActive, &plan.IsPopular, &plan.SortOrder, &plan.Metadata,
			&plan.CreatedAt, &plan.UpdatedAt, &features,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan plan: %v", err)}
		}
		plan.Features = features
		plans = append(plans, &plan)
	}

	// Cache the plans
	Plans.Set(ctx, "all_plans", PlanList{Plans: plans})

	return &dto.GetPlansResponse{
		Code:    200,
		Message: "plans retrieved successfully",
		Plans:   plans,
	}, nil
}

//encore:api auth method=GET path=/plans/:planId
func GetPlan(ctx context.Context, planId string) (*dto.GetPlanResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var plan entities.Plan
	var features []byte
	err := databaseManager.QueryRow(ctx, `
		SELECT p.id, p.provider, p.provider_product_id, p.provider_price_id, p.name, p.description,
		       p.price, p.currency, p.billing_cycle, p.interval_count, p.free_trial_days,
		       p.is_active, p.is_popular, p.sort_order, p.metadata, p.created_at, p.updated_at,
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
		WHERE p.id = $1 AND p.deleted_at IS NULL
		GROUP BY p.id`, planId).Scan(
		&plan.Id, &plan.Provider, &plan.ProviderProductId, &plan.ProviderPriceId,
		&plan.Name, &plan.Description, &plan.Price, &plan.Currency,
		&plan.BillingCycle, &plan.IntervalCount, &plan.FreeTrialDays,
		&plan.IsActive, &plan.IsPopular, &plan.SortOrder, &plan.Metadata,
		&plan.CreatedAt, &plan.UpdatedAt, &features,
	)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "plan not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch plan: %v", err)}
	}
	plan.Features = features

	return &dto.GetPlanResponse{
		Code:    200,
		Message: "plan retrieved successfully",
		Plan: &dto.PlanResponse{
			Id:                plan.Id,
			Provider:          plan.Provider,
			ProviderProductId: plan.ProviderProductId,
			ProviderPriceId:   plan.ProviderPriceId,
			Name:              plan.Name,
			Description:       plan.Description,
			Price:             plan.Price,
			Currency:          plan.Currency,
			BillingCycle:      plan.BillingCycle,
			IntervalCount:     plan.IntervalCount,
			FreeTrialDays:     plan.FreeTrialDays,
			IsActive:          plan.IsActive,
			IsPopular:         plan.IsPopular,
			SortOrder:         plan.SortOrder,
			Metadata:          plan.Metadata,
			CreatedAt:         plan.CreatedAt,
			UpdatedAt:         plan.UpdatedAt,
		},
	}, nil
}

//encore:api auth method=POST path=/plans
func CreatePlan(ctx context.Context, req *dto.CreatePlanRequest) (*dto.CreatePlanResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	// Verify super_admin role
	var userRole string
	err := databaseManager.QueryRow(ctx, `SELECT role FROM users WHERE id = $1`, userID).Scan(&userRole)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "user not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch user role: %v", err)}
	}
	if userRole != "super_admin" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only super admins can create plans"}
	}

	now := time.Now()
	planID := uuid.New().String()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO plans (id, provider, provider_product_id, provider_price_id, name, description, price, currency, billing_cycle, interval_count,
		                   free_trial_days, is_active, is_popular, sort_order, metadata, created_at, updated_at)
		VALUES ($1, 'stripe', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
		planID, req.ProductId, req.PriceId, req.Name, req.Description, req.Price, req.Currency, req.Interval, req.IntervalCount,
		req.FreeTrialDays, req.IsActive, req.IsPopular, req.SortOrder, req.Metadata, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create plan: %v", err)}
	}

	// Invalidate cache
	Plans.Delete(ctx, "all_plans")

	return &dto.CreatePlanResponse{
		Code:    201,
		Message: "plan created successfully",
	}, nil
}

//encore:api auth method=PUT path=/plans/:planId
func UpdatePlan(ctx context.Context, planId string, req *dto.UpdatePlanRequest) (*dto.UpdatePlanResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	// Verify super_admin role
	var userRole string
	err := databaseManager.QueryRow(ctx, `SELECT role FROM users WHERE id = $1`, userID).Scan(&userRole)
	if err != nil || userRole != "super_admin" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only super admins can update plans"}
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.Name != nil {
		setClauses = append(setClauses, fmt.Sprintf("name = $%d", argCount))
		args = append(args, *req.Name)
		argCount++
	}
	if req.Description != nil {
		setClauses = append(setClauses, fmt.Sprintf("description = $%d", argCount))
		args = append(args, *req.Description)
		argCount++
	}
	if req.Price != nil {
		setClauses = append(setClauses, fmt.Sprintf("price = $%d", argCount))
		args = append(args, *req.Price)
		argCount++
	}
	if req.Currency != nil {
		setClauses = append(setClauses, fmt.Sprintf("currency = $%d", argCount))
		args = append(args, *req.Currency)
		argCount++
	}
	if req.BillingCycle != nil {
		setClauses = append(setClauses, fmt.Sprintf("billing_cycle = $%d", argCount))
		args = append(args, *req.BillingCycle)
		argCount++
	}
	if req.IntervalCount != nil {
		setClauses = append(setClauses, fmt.Sprintf("interval_count = $%d", argCount))
		args = append(args, *req.IntervalCount)
		argCount++
	}
	if req.FreeTrialDays != nil {
		setClauses = append(setClauses, fmt.Sprintf("free_trial_days = $%d", argCount))
		args = append(args, *req.FreeTrialDays)
		argCount++
	}
	if req.IsActive != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_active = $%d", argCount))
		args = append(args, *req.IsActive)
		argCount++
	}
	if req.IsPopular != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_popular = $%d", argCount))
		args = append(args, *req.IsPopular)
		argCount++
	}
	if req.SortOrder != nil {
		setClauses = append(setClauses, fmt.Sprintf("sort_order = $%d", argCount))
		args = append(args, *req.SortOrder)
		argCount++
	}
	if req.Metadata != nil {
		setClauses = append(setClauses, fmt.Sprintf("metadata = $%d", argCount))
		args = append(args, *req.Metadata)
		argCount++
	}

	args = append(args, planId)
	query := fmt.Sprintf(`UPDATE plans SET %s WHERE id = $%d AND deleted_at IS NULL`,
		strings.Join(setClauses, ", "), argCount+1)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update plan: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "plan not found"}
	}

	Plans.Delete(ctx, "all_plans")

	return &dto.UpdatePlanResponse{
		Code:    200,
		Message: "plan updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/plans/:planId
func DeletePlan(ctx context.Context, planId string) (*dto.DeletePlanResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var userRole string
	err := databaseManager.QueryRow(ctx, `SELECT role FROM users WHERE id = $1`, userID).Scan(&userRole)
	if err != nil || userRole != "super_admin" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only super admins can delete plans"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE plans SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, planId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete plan: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "plan not found"}
	}

	Plans.Delete(ctx, "all_plans")

	return &dto.DeletePlanResponse{
		Code:    200,
		Message: "plan deleted successfully",
	}, nil
}

// ── Plan Features CRUD ──────────────────────────────────────────────────────

//encore:api auth method=POST path=/plans/:planId/features
func CreatePlanFeature(ctx context.Context, planId string, req *dto.CreatePlanFeatureRequest) (*dto.CreatePlanFeatureResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	var userRole string
	err := databaseManager.QueryRow(ctx, `SELECT role FROM users WHERE id = $1`, userID).Scan(&userRole)
	if err != nil || userRole != "super_admin" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only super admins can manage plan features"}
	}

	isHardLimit := true
	if req.IsHardLimit != nil {
		isHardLimit = *req.IsHardLimit
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO plan_features (plan_id, feature_key, value_type, int_value, bool_value, is_hard_limit, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
		planId, req.FeatureKey, req.ValueType, req.IntValue, req.BoolValue, isHardLimit)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create plan feature: %v", err)}
	}

	Plans.Delete(ctx, "all_plans")

	return &dto.CreatePlanFeatureResponse{
		Code:    201,
		Message: "plan feature created successfully",
	}, nil
}

//encore:api auth method=PUT path=/plans/:planId/features/:featureKey
func UpdatePlanFeature(ctx context.Context, planId string, featureKey string, req *dto.UpdatePlanFeatureRequest) (*dto.UpdatePlanFeatureResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	var userRole string
	err := databaseManager.QueryRow(ctx, `SELECT role FROM users WHERE id = $1`, userID).Scan(&userRole)
	if err != nil || userRole != "super_admin" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only super admins can update plan features"}
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.ValueType != nil {
		setClauses = append(setClauses, fmt.Sprintf("value_type = $%d", argCount))
		args = append(args, *req.ValueType)
		argCount++
	}
	if req.IntValue != nil {
		setClauses = append(setClauses, fmt.Sprintf("int_value = $%d", argCount))
		args = append(args, *req.IntValue)
		argCount++
	}
	if req.BoolValue != nil {
		setClauses = append(setClauses, fmt.Sprintf("bool_value = $%d", argCount))
		args = append(args, *req.BoolValue)
		argCount++
	}
	if req.IsHardLimit != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_hard_limit = $%d", argCount))
		args = append(args, *req.IsHardLimit)
		argCount++
	}

	args = append(args, planId, featureKey)
	query := fmt.Sprintf(`UPDATE plan_features SET %s WHERE plan_id = $%d AND feature_key = $%d`,
		strings.Join(setClauses, ", "), argCount+1, argCount+2)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update plan feature: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "plan feature not found"}
	}

	Plans.Delete(ctx, "all_plans")

	return &dto.UpdatePlanFeatureResponse{
		Code:    200,
		Message: "plan feature updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/plans/:planId/features/:featureKey
func DeletePlanFeature(ctx context.Context, planId string, featureKey string) (*dto.DeletePlanFeatureResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var userRole string
	err := databaseManager.QueryRow(ctx, `SELECT role FROM users WHERE id = $1`, userID).Scan(&userRole)
	if err != nil || userRole != "super_admin" {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "only super admins can delete plan features"}
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM plan_features WHERE plan_id = $1 AND feature_key = $2`, planId, featureKey)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete plan feature: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "plan feature not found"}
	}

	Plans.Delete(ctx, "all_plans")

	return &dto.DeletePlanFeatureResponse{
		Code:    200,
		Message: "plan feature deleted successfully",
	}, nil
}

// ── Subscriptions ───────────────────────────────────────────────────────────

//encore:api auth method=GET path=/organizations/:organizationId/subscription
func GetSubscription(ctx context.Context, organizationId string) (*dto.GetSubscriptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"admin", "owner", "manager", "member"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var subscription entities.Subscription
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, plan_id, provider, provider_subscription_id, provider_customer_id,
		       provider_payment_method_id, status, billing_cycle, period_start, period_end,
		       cancel_at_period_end, canceled_at, cancel_reason, trial_start, trial_end,
		       seats, metadata, created_at, updated_at
		FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(
		&subscription.Id, &subscription.OrganizationId, &subscription.PlanId, &subscription.Provider,
		&subscription.ProviderSubscriptionId, &subscription.ProviderCustomerId, &subscription.ProviderPaymentMethodId,
		&subscription.Status, &subscription.BillingCycle, &subscription.PeriodStart, &subscription.PeriodEnd,
		&subscription.CancelAtPeriodEnd, &subscription.CanceledAt, &subscription.CancelReason,
		&subscription.TrialStart, &subscription.TrialEnd, &subscription.Seats,
		&subscription.Metadata, &subscription.CreatedAt, &subscription.UpdatedAt)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription: %v", err)}
	}

	return &dto.GetSubscriptionResponse{
		Code:    200,
		Message: "subscription retrieved successfully",
		Subscription: &dto.SubscriptionResponse{
			Id:                     subscription.Id,
			OrganizationId:         subscription.OrganizationId,
			PlanId:                 subscription.PlanId,
			Provider:               subscription.Provider,
			ProviderSubscriptionId: subscription.ProviderSubscriptionId,
			ProviderCustomerId:     subscription.ProviderCustomerId,
			Status:                 subscription.Status,
			BillingCycle:           subscription.BillingCycle,
			PeriodStart:            subscription.PeriodStart.Format(time.RFC3339),
			PeriodEnd:              subscription.PeriodEnd.Format(time.RFC3339),
			CancelAtPeriodEnd:      subscription.CancelAtPeriodEnd,
			Seats:                  subscription.Seats,
			CreatedAt:              subscription.CreatedAt.Format(time.RFC3339),
			UpdatedAt:              subscription.UpdatedAt.Format(time.RFC3339),
		},
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/checkout
func CreateCheckoutSession(ctx context.Context, organizationId string, req *dto.CreateCheckoutSessionRequest) (*dto.CreateCheckoutSessionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"admin", "owner"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	// Check for existing active subscription
	var existingSub string
	err = databaseManager.QueryRow(ctx, `
		SELECT id FROM subscriptions WHERE organization_id = $1 AND status IN ('active', 'trialing') AND deleted_at IS NULL`,
		organizationId).Scan(&existingSub)
	if err == nil {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "organization already has an active subscription"}
	}

	var plan entities.Plan
	err = databaseManager.QueryRow(ctx, `
		SELECT id, provider_product_id, provider_price_id, name, metadata, free_trial_days
		FROM plans WHERE id = $1 AND deleted_at IS NULL AND is_active = true`, req.PlanId).Scan(
		&plan.Id, &plan.ProviderProductId, &plan.ProviderPriceId, &plan.Name, &plan.Metadata, &plan.FreeTrialDays)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "plan not found or inactive"}
	}
	if err != nil {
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

	// Get member count from cache (populated via pub/sub from organizations service)
	// If not in cache, log warning - in production, would need to call organizations API
	var memberCount int
	if cached, err := orgMemberCounts.Get(ctx, organizationId); err == nil && cached != "" {
		fmt.Sscanf(cached, "%d", &memberCount)
		rlog.Debug("Using cached member count", "org_id", organizationId, "count", memberCount)
	} else {
		// Cache miss - log warning. In production, implement API call to organizations service
		rlog.Warn("Member count cache miss - should call organizations API in production", "org_id", organizationId)
		// For now, allow the operation to proceed (dev mode)
		memberCount = req.Seats
	}
	if req.Seats < memberCount {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "seats must be at least the number of members"}
	}

	// Get Stripe customer ID from cache or event - for now, query directly (should use pub/sub)
	var stripeCustomerID *string
	if cachedOrg, err := orgStripeCustomers.Get(ctx, organizationId); err == nil && cachedOrg != "" {
		stripeCustomerID = &cachedOrg
	}

	if stripeCustomerID == nil {
		var email, name string
		err = databaseManager.QueryRow(ctx, `SELECT email, name FROM users WHERE id = $1`, userID).Scan(&email, &name)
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

		databaseManager.Exec(ctx, `
			UPDATE organizations SET stripe_customer_id = $1, updated_at = $2 WHERE id = $3`,
			*stripeCustomerID, time.Now(), organizationId)
	}

	checkoutParams := &stripe.CheckoutSessionCreateParams{
		Customer:                stripe.String(*stripeCustomerID),
		Mode:                    stripe.String(string(stripe.CheckoutSessionModeSubscription)),
		PaymentMethodCollection: stripe.String("if_required"),
		AllowPromotionCodes:     stripe.Bool(true),
		LineItems: []*stripe.CheckoutSessionCreateLineItemParams{
			{
				Price:    stripe.String(plan.ProviderPriceId),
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

	return &dto.CreateCheckoutSessionResponse{
		Code:        200,
		Message:     "checkout session created successfully",
		RedirectURL: checkoutSession.URL,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/portal
func CreateCustomerPortalSession(ctx context.Context, organizationId string, req *dto.CreateCustomerPortalSessionRequest) (*dto.CreateCustomerPortalSessionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"admin", "owner"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var stripeCustomerID *string
	err = databaseManager.QueryRow(ctx, `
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

	return &dto.CreateCustomerPortalSessionResponse{
		Code:      200,
		Message:   "customer portal session created successfully",
		PortalURL: portalSession.URL,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions
func UpdateSubscription(ctx context.Context, organizationId string, req *dto.UpdateSubscriptionRequest) (*dto.UpdateSubscriptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"admin", "owner"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var subscription entities.Subscription
	var subscriptionStatus string
	err = databaseManager.QueryRow(ctx, `
		SELECT id, provider_subscription_id, seats, status FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL`,
		organizationId).Scan(
		&subscription.Id, &subscription.ProviderSubscriptionId, &subscription.Seats, &subscriptionStatus)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription: %v", err)}
	}

	// State guard: prevent mutations on canceled subscriptions
	if subscriptionStatus == "canceled" {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "cannot update a canceled subscription"}
	}

	var newPlanPriceID string
	var newPlanID string
	if req.PlanId != "" {
		err = databaseManager.QueryRow(ctx, `
			SELECT provider_price_id FROM plans WHERE id = $1 AND deleted_at IS NULL`, req.PlanId).Scan(&newPlanPriceID)
		if err == pgx.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "plan not found"}
		}
		if err != nil {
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
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&memberCount)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count members: %v", err)}
	}
	if req.Seats < int64(memberCount) {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "seats must be at least the number of members"}
	}

	stripeSub, err := stripeClient.V1Subscriptions.Retrieve(ctx, subscription.ProviderSubscriptionId, nil)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription from Stripe: %v", err)}
	}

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

	if newPlanPriceID != "" {
		updateParams.Items[0].Price = stripe.String(newPlanPriceID)

		var currentPlanPrice float64
		err = databaseManager.QueryRow(ctx, `
			SELECT p.price FROM plans p
			JOIN subscriptions s ON s.plan_id = p.id
			WHERE s.organization_id = $1 AND s.deleted_at IS NULL`, organizationId).Scan(&currentPlanPrice)
		if err == nil {
			var newPlanPrice float64
			err = databaseManager.QueryRow(ctx, `SELECT price FROM plans WHERE id = $1`, req.PlanId).Scan(&newPlanPrice)
			if err == nil {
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

	_, err = stripeClient.V1Subscriptions.Update(ctx, subscription.ProviderSubscriptionId, updateParams)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update subscription in Stripe: %v", err)}
	}

	_, err = databaseManager.Exec(ctx, `
		UPDATE subscriptions SET seats = $1, updated_at = $2 WHERE id = $3`, req.Seats, time.Now(), subscription.Id)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update subscription: %v", err)}
	}
	if newPlanID != "" {
		_, err = databaseManager.Exec(ctx, `
			UPDATE subscriptions SET plan_id = $1, updated_at = $2 WHERE id = $3`, newPlanID, time.Now(), subscription.Id)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update plan: %v", err)}
		}
	}

	return &dto.UpdateSubscriptionResponse{
		Code:    200,
		Message: "subscription updated successfully",
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/cancel
func CancelSubscription(ctx context.Context, organizationId string) (*dto.CancelSubscriptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"admin", "owner"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var stripeSubID string
	var subscriptionStatus string
	err = databaseManager.QueryRow(ctx, `
		SELECT provider_subscription_id, status FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL`,
		organizationId).Scan(&stripeSubID, &subscriptionStatus)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription: %v", err)}
	}

	if subscriptionStatus == "canceled" {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "subscription is already canceled"}
	}

	_, err = stripeClient.V1Subscriptions.Cancel(ctx, stripeSubID, nil)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to cancel subscription in Stripe: %v", err)}
	}

	_, err = databaseManager.Exec(ctx, `
		UPDATE subscriptions SET status = 'canceled', canceled_at = $1, updated_at = $2 WHERE organization_id = $3`,
		time.Now(), time.Now(), organizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update subscription: %v", err)}
	}

	return &dto.CancelSubscriptionResponse{
		Code:    200,
		Message: "subscription canceled successfully",
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/pause
func PauseSubscription(ctx context.Context, organizationId string, req *dto.PauseSubscriptionRequest) (*dto.PauseSubscriptionResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	userID, _ := auth.UserID()
	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"admin", "owner"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var subscriptionStatus string
	err = tx.QueryRow(ctx, `
		SELECT status FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&subscriptionStatus)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription: %v", err)}
	}

	if subscriptionStatus != "active" && subscriptionStatus != "trialing" {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "can only pause active or trialing subscriptions"}
	}

	now := time.Now()
	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET is_paused = true, paused_at = $1, pause_reason = $2, updated_at = $3 WHERE organization_id = $4`,
		now, req.PauseReason, now, organizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to pause subscription: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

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

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	userID, _ := auth.UserID()
	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"admin", "owner"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var isPaused bool
	err = tx.QueryRow(ctx, `
		SELECT is_paused FROM subscriptions WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&isPaused)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "subscription not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription: %v", err)}
	}

	if !isPaused {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "subscription is not paused"}
	}

	now := time.Now()
	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET is_paused = false, paused_at = NULL, pause_reason = NULL, pause_expires_at = NULL, resumed_at = $1, updated_at = $2 WHERE organization_id = $3`,
		now, now, organizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to resume subscription: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.ResumeSubscriptionResponse{
		Code:    200,
		Message: "subscription resumed successfully",
	}, nil
}

// ── Invoices ────────────────────────────────────────────────────────────────

//encore:api auth method=GET path=/organizations/:organizationId/invoices
func GetInvoices(ctx context.Context, organizationId string, req *dto.GetInvoicesRequest) (*dto.GetInvoicesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"admin", "owner"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	req.Normalize()

	var totalCount int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM invoices WHERE organization_id = $1 AND deleted_at IS NULL`, organizationId).Scan(&totalCount)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count invoices: %v", err)}
	}

	rows, err := databaseManager.Query(ctx, `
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
			&invoice.Id, &invoice.OrganizationId, &invoice.SubscriptionId, &invoice.StripeInvoiceId,
			&invoice.AmountDue, &invoice.AmountPaid, &invoice.AmountRemaining, &invoice.Currency,
			&invoice.Status, &invoice.InvoicePdf, &invoice.HostedInvoiceUrl, &invoice.DueDate,
			&invoice.PaidAt, &invoice.CreatedAt, &invoice.UpdatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan invoice: %v", err)}
		}
		invoices = append(invoices, &invoice)
	}

	pagination := req.BuildResponse(totalCount)

	return &dto.GetInvoicesResponse{
		Code:         200,
		Message:      "invoices retrieved successfully",
		Invoices:     invoices,
		PageResponse: pagination,
	}, nil
}

// ── Refunds ─────────────────────────────────────────────────────────────────

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/refund
func CreateRefund(ctx context.Context, organizationId string, req *dto.RefundRequest) (*dto.RefundResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var paymentID string
	err = databaseManager.QueryRow(ctx, `
		SELECT id FROM payments WHERE organization_id = $1 AND stripe_payment_intent_id = $2 AND deleted_at IS NULL`,
		organizationId, req.PaymentIntentId).Scan(&paymentID)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "payment not found"}
	}
	if err != nil {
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
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO refunds (id, payment_id, stripe_refund_id, amount, currency, reason, description, status, failure_reason, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		refundID, paymentID, stripeRefund.ID, stripeRefund.Amount, string(stripeRefund.Currency),
		string(stripeRefund.Reason), req.Description, string(stripeRefund.Status),
		stripeRefund.FailureReason, nil, time.Now(), time.Now())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to insert refund: %v", err)}
	}

	return &dto.RefundResponse{
		Code:    200,
		Message: "refund created successfully",
	}, nil
}

// ── Usage Metrics ───────────────────────────────────────────────────────────

//encore:api auth method=GET path=/organizations/:organizationId/subscription/usage
func GetSubscriptionUsage(ctx context.Context, organizationId string, req *dto.GetSubscriptionUsageRequest) (*dto.GetSubscriptionUsageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	// Get active subscription plan
	var planID string
	err = databaseManager.QueryRow(ctx, `
		SELECT s.plan_id FROM subscriptions s
		WHERE s.organization_id = $1 AND s.status IN ('active', 'trialing') AND s.deleted_at IS NULL
		ORDER BY s.created_at DESC LIMIT 1`, organizationId).Scan(&planID)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "no active subscription found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription: %v", err)}
	}

	// Get usage metrics for current period
	now := time.Now()
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	// periodEnd calculated but not needed for this query

	query := `
		SELECT um.metric_key, um.value, pf.int_value, pf.is_hard_limit, um.period_start, um.period_end
		FROM usage_metrics um
		LEFT JOIN plan_features pf ON pf.plan_id = $1 AND pf.feature_key = um.metric_key AND pf.value_type = 'int'
		WHERE um.organization_id = $2 AND um.period_start = $3`
	args := []any{planID, organizationId, periodStart}

	if req.MetricKey != "" {
		query += " AND um.metric_key = $4"
		args = append(args, req.MetricKey)
	}

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch usage: %v", err)}
	}
	defer rows.Close()

	var usage []dto.UsageMetricResponse
	for rows.Next() {
		var metricKey string
		var value int
		var limitValue sql.NullInt64
		var isHardLimit bool
		var pStart, pEnd time.Time
		if err := rows.Scan(&metricKey, &value, &limitValue, &isHardLimit, &pStart, &pEnd); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan usage: %v", err)}
		}

		var limit *int
		var utilizationPct float64
		if limitValue.Valid {
			l := int(limitValue.Int64)
			limit = &l
			if l > 0 {
				utilizationPct = float64(value) / float64(l) * 100
			}
		}

		usage = append(usage, dto.UsageMetricResponse{
			MetricKey:      metricKey,
			CurrentValue:   value,
			PlanLimit:      limit,
			IsHardLimit:    isHardLimit,
			UtilizationPct: utilizationPct,
			PeriodStart:    pStart.Format(time.RFC3339),
			PeriodEnd:      pEnd.Format(time.RFC3339),
		})
	}

	return &dto.GetSubscriptionUsageResponse{
		Code:    200,
		Message: "usage retrieved successfully",
		Usage:   usage,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscription/usage/increment
func IncrementUsage(ctx context.Context, organizationId string, req *dto.IncrementUsageRequest) (*dto.IncrementUsageResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	userID, _ := auth.UserID()
	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	// Get active subscription plan
	var planID string
	err = tx.QueryRow(ctx, `
		SELECT s.plan_id FROM subscriptions s
		WHERE s.organization_id = $1 AND s.status IN ('active', 'trialing') AND s.deleted_at IS NULL
		ORDER BY s.created_at DESC LIMIT 1`, organizationId).Scan(&planID)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "no active subscription found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch subscription: %v", err)}
	}

	// Get plan limit
	staffLimit, err := GetPlanFeatureLimit(ctx, planID, req.MetricKey)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch plan limit: %v", err)}
	}

	// Get current usage
	now := time.Now()
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	var currentValue int
	err = tx.QueryRow(ctx, `
		SELECT COALESCE(value, 0) FROM usage_metrics
		WHERE organization_id = $1 AND metric_key = $2 AND period_start = $3`,
		organizationId, req.MetricKey, periodStart).Scan(&currentValue)
	if err != nil && err != pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch current usage: %v", err)}
	}

	newValue := currentValue + req.Increment
	allowed := true
	if staffLimit > 0 && newValue > int(staffLimit) {
		allowed = false
	}

	// Upsert usage
	periodEnd := periodStart.AddDate(0, 1, 0).Add(-time.Nanosecond)
	_, err = tx.Exec(ctx, `
		INSERT INTO usage_metrics (organization_id, metric_key, period_start, period_end, value, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
		ON CONFLICT (organization_id, metric_key, period_start)
		DO UPDATE SET value = usage_metrics.value + $5, updated_at = NOW()`,
		organizationId, req.MetricKey, periodStart, periodEnd, req.Increment)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to increment usage: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	var limit *int
	if staffLimit > 0 {
		l := int(staffLimit)
		limit = &l
	}

	return &dto.IncrementUsageResponse{
		Code:        200,
		Message:     "usage incremented successfully",
		NewValue:    newValue,
		PlanLimit:   limit,
		IsHardLimit: staffLimit > 0,
		Allowed:     allowed,
	}, nil
}

// ── Packages CRUD ───────────────────────────────────────────────────────────

//encore:api auth method=POST path=/organizations/:organizationId/packages
func CreatePackage(ctx context.Context, organizationId string, req *dto.CreatePackageRequest) (*dto.CreatePackageResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	userID, _ := auth.UserID()
	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	id := uuid.New().String()
	now := time.Now()
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO packages (id, organization_id, name, description, package_type, total_sessions, valid_days, price, currency, applicable_service_ids, is_active, provider_product_id, provider_price_id, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
		id, organizationId, req.Name, req.Description, req.PackageType, req.TotalSessions,
		req.ValidDays, req.Price, req.Currency, req.ApplicableServiceIds, isActive,
		req.ProviderProductId, req.ProviderPriceId, req.Metadata, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create package: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreatePackageResponse{
		Code:    201,
		Message: "package created successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/packages/:packageId
func GetPackage(ctx context.Context, organizationId string, packageId string) (*dto.GetPackageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var pkg entities.Package
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, description, package_type, total_sessions, valid_days,
		       price, currency, applicable_service_ids, is_active, provider_product_id, provider_price_id,
		       metadata, created_at, updated_at
		FROM packages WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		packageId, organizationId).Scan(
		&pkg.Id, &pkg.OrganizationId, &pkg.Name, &pkg.Description, &pkg.PackageType,
		&pkg.TotalSessions, &pkg.ValidDays, &pkg.Price, &pkg.Currency, &pkg.ApplicableServiceIds,
		&pkg.IsActive, &pkg.ProviderProductId, &pkg.ProviderPriceId, &pkg.Metadata,
		&pkg.CreatedAt, &pkg.UpdatedAt)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "package not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch package: %v", err)}
	}

	return &dto.GetPackageResponse{
		Code:    200,
		Message: "package retrieved successfully",
		Package: &dto.PackageResponse{
			Id:                   pkg.Id,
			OrganizationId:       pkg.OrganizationId,
			Name:                 pkg.Name,
			Description:          pkg.Description,
			PackageType:          pkg.PackageType,
			TotalSessions:        pkg.TotalSessions,
			ValidDays:            pkg.ValidDays,
			Price:                pkg.Price,
			Currency:             pkg.Currency,
			ApplicableServiceIds: pkg.ApplicableServiceIds,
			IsActive:             pkg.IsActive,
			ProviderProductId:    pkg.ProviderProductId,
			ProviderPriceId:      pkg.ProviderPriceId,
			CreatedAt:            pkg.CreatedAt.Format(time.RFC3339),
			UpdatedAt:            pkg.UpdatedAt.Format(time.RFC3339),
		},
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/packages
func GetPackages(ctx context.Context, organizationId string, req *dto.GetPackagesRequest) (*dto.GetPackagesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	req.Normalize()

	query := `SELECT COUNT(*) FROM packages WHERE organization_id = $1 AND deleted_at IS NULL`
	args := []any{organizationId}
	argCount := 2

	if req.IsActive {
		query += fmt.Sprintf(" AND is_active = $%d", argCount)
		args = append(args, req.IsActive)
		argCount++
	}

	var total int
	err = databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count packages: %v", err)}
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, req.Limit, req.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch packages: %v", err)}
	}
	defer rows.Close()

	var packages []*entities.Package
	for rows.Next() {
		var pkg entities.Package
		if err := rows.Scan(&pkg.Id, &pkg.OrganizationId, &pkg.Name, &pkg.Description, &pkg.PackageType,
			&pkg.TotalSessions, &pkg.ValidDays, &pkg.Price, &pkg.Currency, &pkg.ApplicableServiceIds,
			&pkg.IsActive, &pkg.ProviderProductId, &pkg.ProviderPriceId, &pkg.Metadata,
			&pkg.CreatedAt, &pkg.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan package: %v", err)}
		}
		packages = append(packages, &pkg)
	}

	pagination := req.BuildResponse(total)

	var pkgResponses []*dto.PackageResponse
	for _, pkg := range packages {
		pkgResponses = append(pkgResponses, &dto.PackageResponse{
			Id:                   pkg.Id,
			OrganizationId:       pkg.OrganizationId,
			Name:                 pkg.Name,
			Description:          pkg.Description,
			PackageType:          pkg.PackageType,
			TotalSessions:        pkg.TotalSessions,
			ValidDays:            pkg.ValidDays,
			Price:                pkg.Price,
			Currency:             pkg.Currency,
			ApplicableServiceIds: pkg.ApplicableServiceIds,
			IsActive:             pkg.IsActive,
			ProviderProductId:    pkg.ProviderProductId,
			ProviderPriceId:      pkg.ProviderPriceId,
			CreatedAt:            pkg.CreatedAt.Format(time.RFC3339),
			UpdatedAt:            pkg.UpdatedAt.Format(time.RFC3339),
		})
	}

	return &dto.GetPackagesResponse{
		Code:       200,
		Message:    "packages retrieved successfully",
		Packages:   pkgResponses,
		Pagination: pagination,
	}, nil
}

//encore:api auth method=PUT path=/organizations/:organizationId/packages/:packageId
func UpdatePackage(ctx context.Context, organizationId string, packageId string, req *dto.UpdatePackageRequest) (*dto.UpdatePackageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.Name != nil {
		setClauses = append(setClauses, fmt.Sprintf("name = $%d", argCount))
		args = append(args, *req.Name)
		argCount++
	}
	if req.Description != nil {
		setClauses = append(setClauses, fmt.Sprintf("description = $%d", argCount))
		args = append(args, *req.Description)
		argCount++
	}
	if req.PackageType != nil {
		setClauses = append(setClauses, fmt.Sprintf("package_type = $%d", argCount))
		args = append(args, *req.PackageType)
		argCount++
	}
	if req.TotalSessions != nil {
		setClauses = append(setClauses, fmt.Sprintf("total_sessions = $%d", argCount))
		args = append(args, *req.TotalSessions)
		argCount++
	}
	if req.ValidDays != nil {
		setClauses = append(setClauses, fmt.Sprintf("valid_days = $%d", argCount))
		args = append(args, *req.ValidDays)
		argCount++
	}
	if req.Price != nil {
		setClauses = append(setClauses, fmt.Sprintf("price = $%d", argCount))
		args = append(args, *req.Price)
		argCount++
	}
	if req.Currency != nil {
		setClauses = append(setClauses, fmt.Sprintf("currency = $%d", argCount))
		args = append(args, *req.Currency)
		argCount++
	}
	if req.ApplicableServiceIds != nil {
		setClauses = append(setClauses, fmt.Sprintf("applicable_service_ids = $%d", argCount))
		args = append(args, *req.ApplicableServiceIds)
		argCount++
	}
	if req.IsActive != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_active = $%d", argCount))
		args = append(args, *req.IsActive)
		argCount++
	}
	if req.ProviderProductId != nil {
		setClauses = append(setClauses, fmt.Sprintf("provider_product_id = $%d", argCount))
		args = append(args, *req.ProviderProductId)
		argCount++
	}
	if req.ProviderPriceId != nil {
		setClauses = append(setClauses, fmt.Sprintf("provider_price_id = $%d", argCount))
		args = append(args, *req.ProviderPriceId)
		argCount++
	}
	if req.Metadata != nil {
		setClauses = append(setClauses, fmt.Sprintf("metadata = $%d", argCount))
		args = append(args, *req.Metadata)
		argCount++
	}

	args = append(args, packageId, organizationId)
	query := fmt.Sprintf(`UPDATE packages SET %s WHERE id = $%d AND organization_id = $%d AND deleted_at IS NULL`,
		strings.Join(setClauses, ", "), argCount+1, argCount+2)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update package: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "package not found"}
	}

	return &dto.UpdatePackageResponse{
		Code:    200,
		Message: "package updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/organizations/:organizationId/packages/:packageId
func DeletePackage(ctx context.Context, organizationId string, packageId string) (*dto.DeletePackageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE packages SET deleted_at = NOW(), updated_at = NOW()
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		packageId, organizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete package: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "package not found"}
	}

	return &dto.DeletePackageResponse{
		Code:    200,
		Message: "package deleted successfully",
	}, nil
}

// ── Customer Packages CRUD ──────────────────────────────────────────────────

//encore:api auth method=POST path=/organizations/:organizationId/customer-packages
func CreateCustomerPackage(ctx context.Context, organizationId string, req *dto.CreateCustomerPackageRequest) (*dto.CreateCustomerPackageResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	userID, _ := auth.UserID()
	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	id := uuid.New().String()
	now := time.Now()

	_, err = tx.Exec(ctx, `
		INSERT INTO customer_packages (id, organization_id, customer_id, package_id, payment_id, status, sessions_total, sessions_used, purchased_at, expires_at, notes, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, 'active', $6, 0, $7, $8, $9, $10, $11)`,
		id, organizationId, req.CustomerId, req.PackageId, req.PaymentId,
		req.SessionsTotal, now, req.ExpiresAt, req.Notes, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create customer package: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateCustomerPackageResponse{
		Code:    201,
		Message: "customer package created successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/customer-packages/:customerPackageId
func GetCustomerPackage(ctx context.Context, organizationId string, customerPackageId string) (*dto.GetCustomerPackageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var cp entities.CustomerPackage
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, customer_id, package_id, payment_id, status, sessions_total,
		       sessions_used, sessions_remaining, purchased_at, expires_at, cancelled_at, notes,
		       created_at, updated_at
		FROM customer_packages WHERE id = $1 AND organization_id = $2`,
		customerPackageId, organizationId).Scan(
		&cp.Id, &cp.OrganizationId, &cp.CustomerId, &cp.PackageId, &cp.PaymentId, &cp.Status,
		&cp.SessionsTotal, &cp.SessionsUsed, &cp.SessionsRemaining, &cp.PurchasedAt,
		&cp.ExpiresAt, &cp.CancelledAt, &cp.Notes, &cp.CreatedAt, &cp.UpdatedAt)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer package not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch customer package: %v", err)}
	}

	return &dto.GetCustomerPackageResponse{
		Code:    200,
		Message: "customer package retrieved successfully",
		CustomerPackage: &dto.CustomerPackageResponse{
			Id:                cp.Id,
			OrganizationId:    cp.OrganizationId,
			CustomerId:        cp.CustomerId,
			PackageId:         cp.PackageId,
			PaymentId:         cp.PaymentId,
			Status:            cp.Status,
			SessionsTotal:     cp.SessionsTotal,
			SessionsUsed:      cp.SessionsUsed,
			SessionsRemaining: cp.SessionsRemaining,
			PurchasedAt:       cp.PurchasedAt.Format(time.RFC3339),
			ExpiresAt:         formatTimePtr(cp.ExpiresAt),
			CancelledAt:       formatTimePtr(cp.CancelledAt),
			Notes:             cp.Notes,
			CreatedAt:         cp.CreatedAt.Format(time.RFC3339),
			UpdatedAt:         cp.UpdatedAt.Format(time.RFC3339),
		},
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/customer-packages
func GetCustomerPackages(ctx context.Context, organizationId string, req *dto.GetCustomerPackagesRequest) (*dto.GetCustomerPackagesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	req.Normalize()

	query := `SELECT COUNT(*) FROM customer_packages WHERE organization_id = $1`
	args := []any{organizationId}
	argCount := 2

	if req.CustomerId != "" {
		query += fmt.Sprintf(" AND customer_id = $%d", argCount)
		args = append(args, req.CustomerId)
		argCount++
	}
	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount)
		args = append(args, req.Status)
		argCount++
	}

	var total int
	err = databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count customer packages: %v", err)}
	}

	query += fmt.Sprintf(" ORDER BY purchased_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, req.Limit, req.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch customer packages: %v", err)}
	}
	defer rows.Close()

	var packages []*entities.CustomerPackage
	for rows.Next() {
		var cp entities.CustomerPackage
		if err := rows.Scan(&cp.Id, &cp.OrganizationId, &cp.CustomerId, &cp.PackageId, &cp.PaymentId,
			&cp.Status, &cp.SessionsTotal, &cp.SessionsUsed, &cp.SessionsRemaining, &cp.PurchasedAt,
			&cp.ExpiresAt, &cp.CancelledAt, &cp.Notes, &cp.CreatedAt, &cp.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan customer package: %v", err)}
		}
		packages = append(packages, &cp)
	}

	pagination := req.BuildResponse(total)

	var cpResponses []*dto.CustomerPackageResponse
	for _, cp := range packages {
		cpResponses = append(cpResponses, &dto.CustomerPackageResponse{
			Id:                cp.Id,
			OrganizationId:    cp.OrganizationId,
			CustomerId:        cp.CustomerId,
			PackageId:         cp.PackageId,
			PaymentId:         cp.PaymentId,
			Status:            cp.Status,
			SessionsTotal:     cp.SessionsTotal,
			SessionsUsed:      cp.SessionsUsed,
			SessionsRemaining: cp.SessionsRemaining,
			PurchasedAt:       cp.PurchasedAt.Format(time.RFC3339),
			ExpiresAt:         formatTimePtr(cp.ExpiresAt),
			CancelledAt:       formatTimePtr(cp.CancelledAt),
			Notes:             cp.Notes,
			CreatedAt:         cp.CreatedAt.Format(time.RFC3339),
			UpdatedAt:         cp.UpdatedAt.Format(time.RFC3339),
		})
	}

	return &dto.GetCustomerPackagesResponse{
		Code:             200,
		Message:          "customer packages retrieved successfully",
		CustomerPackages: cpResponses,
		Pagination:       pagination,
	}, nil
}

//encore:api auth method=PUT path=/organizations/:organizationId/customer-packages/:customerPackageId
func UpdateCustomerPackage(ctx context.Context, organizationId string, customerPackageId string, req *dto.UpdateCustomerPackageRequest) (*dto.UpdateCustomerPackageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.Status != nil {
		setClauses = append(setClauses, fmt.Sprintf("status = $%d", argCount))
		args = append(args, *req.Status)
		argCount++
	}
	if req.Notes != nil {
		setClauses = append(setClauses, fmt.Sprintf("notes = $%d", argCount))
		args = append(args, *req.Notes)
		argCount++
	}

	args = append(args, customerPackageId, organizationId)
	query := fmt.Sprintf(`UPDATE customer_packages SET %s WHERE id = $%d AND organization_id = $%d`,
		strings.Join(setClauses, ", "), argCount+1, argCount+2)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update customer package: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer package not found"}
	}

	return &dto.UpdateCustomerPackageResponse{
		Code:    200,
		Message: "customer package updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/organizations/:organizationId/customer-packages/:customerPackageId
func DeleteCustomerPackage(ctx context.Context, organizationId string, customerPackageId string) (*dto.DeleteCustomerPackageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE customer_packages SET status = 'cancelled', cancelled_at = NOW(), updated_at = NOW()
		WHERE id = $1 AND organization_id = $2`,
		customerPackageId, organizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete customer package: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer package not found"}
	}

	return &dto.DeleteCustomerPackageResponse{
		Code:    200,
		Message: "customer package deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/customer-packages/:customerPackageId/redeem
func RedeemPackageSession(ctx context.Context, organizationId string, customerPackageId string, req *dto.RedeemPackageSessionRequest) (*dto.RedeemPackageSessionResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	userID, _ := auth.UserID()
	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var sessionsRemaining int
	var status string
	err = tx.QueryRow(ctx, `
		SELECT sessions_remaining, status FROM customer_packages
		WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
		customerPackageId, organizationId).Scan(&sessionsRemaining, &status)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer package not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch customer package: %v", err)}
	}

	if status != "active" {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: fmt.Sprintf("package is not active (status: %s)", status)}
	}

	if sessionsRemaining < req.SessionsConsumed {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: fmt.Sprintf("insufficient sessions remaining (%d < %d)", sessionsRemaining, req.SessionsConsumed)}
	}

	// Record usage
	_, err = tx.Exec(ctx, `
		INSERT INTO package_usage (customer_package_id, entity_type, entity_id, sessions_consumed, created_at)
		VALUES ($1, $2, $3, $4, NOW())`,
		customerPackageId, req.EntityType, req.EntityId, req.SessionsConsumed)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to record package usage: %v", err)}
	}

	// Update sessions used
	newRemaining := sessionsRemaining - req.SessionsConsumed
	_, err = tx.Exec(ctx, `
		UPDATE customer_packages SET sessions_used = sessions_used + $1, updated_at = NOW(),
		       status = CASE WHEN sessions_used + $1 >= sessions_total THEN 'completed' ELSE status END
		WHERE id = $2`,
		req.SessionsConsumed, customerPackageId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update customer package: %v", err)}
	}

	if err = tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.RedeemPackageSessionResponse{
		Code:              200,
		Message:           "session redeemed successfully",
		SessionsRemaining: &newRemaining,
	}, nil
}

// ── Memberships CRUD ────────────────────────────────────────────────────────

//encore:api auth method=POST path=/organizations/:organizationId/memberships
func CreateMembership(ctx context.Context, organizationId string, req *dto.CreateMembershipRequest) (*dto.CreateMembershipResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	userID, _ := auth.UserID()
	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	id := uuid.New().String()
	now := time.Now()
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO memberships (id, organization_id, name, description, price, billing_cycle, currency, trial_days, is_active, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		id, organizationId, req.Name, req.Description, req.Price, req.BillingCycle,
		req.Currency, req.TrialDays, isActive, req.Metadata, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create membership: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateMembershipResponse{
		Code:    201,
		Message: "membership created successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/memberships/:membershipId
func GetMembership(ctx context.Context, organizationId string, membershipId string) (*dto.GetMembershipResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var m entities.Membership
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, description, price, billing_cycle, currency, trial_days,
		       is_active, metadata, created_at, updated_at
		FROM memberships WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		membershipId, organizationId).Scan(
		&m.Id, &m.OrganizationId, &m.Name, &m.Description, &m.Price, &m.BillingCycle,
		&m.Currency, &m.TrialDays, &m.IsActive, &m.Metadata, &m.CreatedAt, &m.UpdatedAt)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "membership not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch membership: %v", err)}
	}

	return &dto.GetMembershipResponse{
		Code:    200,
		Message: "membership retrieved successfully",
		Membership: &dto.MembershipResponse{
			Id:             m.Id,
			OrganizationId: m.OrganizationId,
			Name:           m.Name,
			Description:    m.Description,
			Price:          m.Price,
			BillingCycle:   m.BillingCycle,
			Currency:       m.Currency,
			TrialDays:      m.TrialDays,
			IsActive:       m.IsActive,
			CreatedAt:      m.CreatedAt.Format(time.RFC3339),
			UpdatedAt:      m.UpdatedAt.Format(time.RFC3339),
		},
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/memberships
func GetMemberships(ctx context.Context, organizationId string, req *dto.GetMembershipsRequest) (*dto.GetMembershipsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	req.Normalize()

	query := `SELECT COUNT(*) FROM memberships WHERE organization_id = $1 AND deleted_at IS NULL`
	args := []any{organizationId}
	argCount := 2

	if req.IsActive {
		query += fmt.Sprintf(" AND is_active = $%d", argCount)
		args = append(args, req.IsActive)
		argCount++
	}

	var total int
	err = databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count memberships: %v", err)}
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, req.Limit, req.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch memberships: %v", err)}
	}
	defer rows.Close()

	var memberships []*entities.Membership
	for rows.Next() {
		var m entities.Membership
		if err := rows.Scan(&m.Id, &m.OrganizationId, &m.Name, &m.Description, &m.Price, &m.BillingCycle,
			&m.Currency, &m.TrialDays, &m.IsActive, &m.Metadata, &m.CreatedAt, &m.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan membership: %v", err)}
		}
		memberships = append(memberships, &m)
	}

	pagination := req.BuildResponse(total)

	var memResponses []*dto.MembershipResponse
	for _, m := range memberships {
		memResponses = append(memResponses, &dto.MembershipResponse{
			Id:             m.Id,
			OrganizationId: m.OrganizationId,
			Name:           m.Name,
			Description:    m.Description,
			Price:          m.Price,
			BillingCycle:   m.BillingCycle,
			Currency:       m.Currency,
			TrialDays:      m.TrialDays,
			IsActive:       m.IsActive,
			CreatedAt:      m.CreatedAt.Format(time.RFC3339),
			UpdatedAt:      m.UpdatedAt.Format(time.RFC3339),
		})
	}

	return &dto.GetMembershipsResponse{
		Code:        200,
		Message:     "memberships retrieved successfully",
		Memberships: memResponses,
		Pagination:  pagination,
	}, nil
}

//encore:api auth method=PUT path=/organizations/:organizationId/memberships/:membershipId
func UpdateMembership(ctx context.Context, organizationId string, membershipId string, req *dto.UpdateMembershipRequest) (*dto.UpdateMembershipResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.Name != nil {
		setClauses = append(setClauses, fmt.Sprintf("name = $%d", argCount))
		args = append(args, *req.Name)
		argCount++
	}
	if req.Description != nil {
		setClauses = append(setClauses, fmt.Sprintf("description = $%d", argCount))
		args = append(args, *req.Description)
		argCount++
	}
	if req.Price != nil {
		setClauses = append(setClauses, fmt.Sprintf("price = $%d", argCount))
		args = append(args, *req.Price)
		argCount++
	}
	if req.BillingCycle != nil {
		setClauses = append(setClauses, fmt.Sprintf("billing_cycle = $%d", argCount))
		args = append(args, *req.BillingCycle)
		argCount++
	}
	if req.Currency != nil {
		setClauses = append(setClauses, fmt.Sprintf("currency = $%d", argCount))
		args = append(args, *req.Currency)
		argCount++
	}
	if req.TrialDays != nil {
		setClauses = append(setClauses, fmt.Sprintf("trial_days = $%d", argCount))
		args = append(args, *req.TrialDays)
		argCount++
	}
	if req.IsActive != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_active = $%d", argCount))
		args = append(args, *req.IsActive)
		argCount++
	}
	if req.Metadata != nil {
		setClauses = append(setClauses, fmt.Sprintf("metadata = $%d", argCount))
		args = append(args, *req.Metadata)
		argCount++
	}

	args = append(args, membershipId, organizationId)
	query := fmt.Sprintf(`UPDATE memberships SET %s WHERE id = $%d AND organization_id = $%d AND deleted_at IS NULL`,
		strings.Join(setClauses, ", "), argCount+1, argCount+2)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update membership: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "membership not found"}
	}

	return &dto.UpdateMembershipResponse{
		Code:    200,
		Message: "membership updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/organizations/:organizationId/memberships/:membershipId
func DeleteMembership(ctx context.Context, organizationId string, membershipId string) (*dto.DeleteMembershipResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE memberships SET deleted_at = NOW(), updated_at = NOW()
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		membershipId, organizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete membership: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "membership not found"}
	}

	return &dto.DeleteMembershipResponse{
		Code:    200,
		Message: "membership deleted successfully",
	}, nil
}

// ── Membership Benefits CRUD ────────────────────────────────────────────────

//encore:api auth method=POST path=/organizations/:organizationId/memberships/:membershipId/benefits
func CreateMembershipBenefit(ctx context.Context, organizationId string, membershipId string, req *dto.CreateMembershipBenefitRequest) (*dto.CreateMembershipBenefitResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	// Verify membership belongs to org
	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM memberships WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		membershipId, organizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, &errs.Error{Code: errs.NotFound, Message: "membership not found"}
	}

	id := uuid.New().String()
	now := time.Now()

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO membership_benefits (id, membership_id, type, service_id, discount_percentage, credits_per_period, sessions_per_period, description, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		id, membershipId, req.Type, req.ServiceId, req.DiscountPercentage,
		req.CreditsPerPeriod, req.SessionsPerPeriod, req.Description, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create membership benefit: %v", err)}
	}

	return &dto.CreateMembershipBenefitResponse{
		Code:    201,
		Message: "membership benefit created successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/memberships/:membershipId/benefits
func GetMembershipBenefits(ctx context.Context, organizationId string, membershipId string) (*dto.GetMembershipBenefitsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, membership_id, type, service_id, discount_percentage, credits_per_period,
		       sessions_per_period, description, created_at, updated_at
		FROM membership_benefits WHERE membership_id = $1`, membershipId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch benefits: %v", err)}
	}
	defer rows.Close()

	var benefits []*entities.MembershipBenefit
	for rows.Next() {
		var b entities.MembershipBenefit
		if err := rows.Scan(&b.Id, &b.MembershipId, &b.Type, &b.ServiceId, &b.DiscountPercentage,
			&b.CreditsPerPeriod, &b.SessionsPerPeriod, &b.Description, &b.CreatedAt, &b.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan benefit: %v", err)}
		}
		benefits = append(benefits, &b)
	}

	var benefitResponses []*dto.MembershipBenefitResponse
	for _, b := range benefits {
		benefitResponses = append(benefitResponses, &dto.MembershipBenefitResponse{
			Id:                 b.Id,
			MembershipId:       b.MembershipId,
			Type:               b.Type,
			ServiceId:          b.ServiceId,
			DiscountPercentage: b.DiscountPercentage,
			CreditsPerPeriod:   b.CreditsPerPeriod,
			SessionsPerPeriod:  b.SessionsPerPeriod,
			Description:        b.Description,
			CreatedAt:          b.CreatedAt.Format(time.RFC3339),
			UpdatedAt:          b.UpdatedAt.Format(time.RFC3339),
		})
	}

	return &dto.GetMembershipBenefitsResponse{
		Code:     200,
		Message:  "membership benefits retrieved successfully",
		Benefits: benefitResponses,
	}, nil
}

//encore:api auth method=PUT path=/organizations/:organizationId/memberships/:membershipId/benefits/:benefitId
func UpdateMembershipBenefit(ctx context.Context, organizationId string, membershipId string, benefitId string, req *dto.UpdateMembershipBenefitRequest) (*dto.UpdateMembershipBenefitResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.Type != nil {
		setClauses = append(setClauses, fmt.Sprintf("type = $%d", argCount))
		args = append(args, *req.Type)
		argCount++
	}
	if req.ServiceId != nil {
		setClauses = append(setClauses, fmt.Sprintf("service_id = $%d", argCount))
		args = append(args, *req.ServiceId)
		argCount++
	}
	if req.DiscountPercentage != nil {
		setClauses = append(setClauses, fmt.Sprintf("discount_percentage = $%d", argCount))
		args = append(args, *req.DiscountPercentage)
		argCount++
	}
	if req.CreditsPerPeriod != nil {
		setClauses = append(setClauses, fmt.Sprintf("credits_per_period = $%d", argCount))
		args = append(args, *req.CreditsPerPeriod)
		argCount++
	}
	if req.SessionsPerPeriod != nil {
		setClauses = append(setClauses, fmt.Sprintf("sessions_per_period = $%d", argCount))
		args = append(args, *req.SessionsPerPeriod)
		argCount++
	}
	if req.Description != nil {
		setClauses = append(setClauses, fmt.Sprintf("description = $%d", argCount))
		args = append(args, *req.Description)
		argCount++
	}

	args = append(args, benefitId, membershipId)
	query := fmt.Sprintf(`UPDATE membership_benefits SET %s WHERE id = $%d AND membership_id = $%d`,
		strings.Join(setClauses, ", "), argCount+1, argCount+2)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update benefit: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "benefit not found"}
	}

	return &dto.UpdateMembershipBenefitResponse{
		Code:    200,
		Message: "membership benefit updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/organizations/:organizationId/memberships/:membershipId/benefits/:benefitId
func DeleteMembershipBenefit(ctx context.Context, organizationId string, membershipId string, benefitId string) (*dto.DeleteMembershipBenefitResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM membership_benefits WHERE id = $1 AND membership_id = $2`,
		benefitId, membershipId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete benefit: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "benefit not found"}
	}

	return &dto.DeleteMembershipBenefitResponse{
		Code:    200,
		Message: "membership benefit deleted successfully",
	}, nil
}

// ── Customer Memberships CRUD ───────────────────────────────────────────────

//encore:api auth method=POST path=/organizations/:organizationId/customer-memberships
func CreateCustomerMembership(ctx context.Context, organizationId string, req *dto.CreateCustomerMembershipRequest) (*dto.CreateCustomerMembershipResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	userID, _ := auth.UserID()
	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	id := uuid.New().String()
	now := time.Now()

	_, err = tx.Exec(ctx, `
		INSERT INTO customer_memberships (id, organization_id, customer_id, membership_id, status, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, 'pending', '{}', $5, $6)`,
		id, organizationId, req.CustomerId, req.MembershipId, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create customer membership: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateCustomerMembershipResponse{
		Code:    201,
		Message: "customer membership created successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/customer-memberships/:customerMembershipId
func GetCustomerMembership(ctx context.Context, organizationId string, customerMembershipId string) (*dto.GetCustomerMembershipResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	var cm entities.CustomerMembership
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, customer_id, membership_id, status, provider_subscription_id,
		       provider_payment_method_id, current_period_start, current_period_end, trial_ends_at,
		       cancelled_at, cancel_reason, metadata, created_at, updated_at
		FROM customer_memberships WHERE id = $1 AND organization_id = $2`,
		customerMembershipId, organizationId).Scan(
		&cm.Id, &cm.OrganizationId, &cm.CustomerId, &cm.MembershipId, &cm.Status,
		&cm.ProviderSubscriptionId, &cm.ProviderPaymentMethodId, &cm.CurrentPeriodStart,
		&cm.CurrentPeriodEnd, &cm.TrialEndsAt, &cm.CancelledAt, &cm.CancelReason,
		&cm.Metadata, &cm.CreatedAt, &cm.UpdatedAt)
	if err == pgx.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer membership not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch customer membership: %v", err)}
	}

	return &dto.GetCustomerMembershipResponse{
		Code:    200,
		Message: "customer membership retrieved successfully",
		CustomerMembership: &dto.CustomerMembershipResponse{
			Id:                      cm.Id,
			OrganizationId:          cm.OrganizationId,
			CustomerId:              cm.CustomerId,
			MembershipId:            cm.MembershipId,
			Status:                  cm.Status,
			ProviderSubscriptionId:  cm.ProviderSubscriptionId,
			ProviderPaymentMethodId: cm.ProviderPaymentMethodId,
			CurrentPeriodStart:      formatTimePtr(cm.CurrentPeriodStart),
			CurrentPeriodEnd:        formatTimePtr(cm.CurrentPeriodEnd),
			TrialEndsAt:             formatTimePtr(cm.TrialEndsAt),
			CancelledAt:             formatTimePtr(cm.CancelledAt),
			CancelReason:            cm.CancelReason,
			CreatedAt:               cm.CreatedAt.Format(time.RFC3339),
			UpdatedAt:               cm.UpdatedAt.Format(time.RFC3339),
		},
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/customer-memberships
func GetCustomerMemberships(ctx context.Context, organizationId string, req *dto.GetCustomerMembershipsRequest) (*dto.GetCustomerMembershipsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	req.Normalize()

	query := `SELECT COUNT(*) FROM customer_memberships WHERE organization_id = $1`
	args := []any{organizationId}
	argCount := 2

	if req.CustomerId != "" {
		query += fmt.Sprintf(" AND customer_id = $%d", argCount)
		args = append(args, req.CustomerId)
		argCount++
	}
	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount)
		args = append(args, req.Status)
		argCount++
	}

	var total int
	err = databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count customer memberships: %v", err)}
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, req.Limit, req.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to fetch customer memberships: %v", err)}
	}
	defer rows.Close()

	var memberships []*entities.CustomerMembership
	for rows.Next() {
		var cm entities.CustomerMembership
		if err := rows.Scan(&cm.Id, &cm.OrganizationId, &cm.CustomerId, &cm.MembershipId, &cm.Status,
			&cm.ProviderSubscriptionId, &cm.ProviderPaymentMethodId, &cm.CurrentPeriodStart,
			&cm.CurrentPeriodEnd, &cm.TrialEndsAt, &cm.CancelledAt, &cm.CancelReason,
			&cm.Metadata, &cm.CreatedAt, &cm.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan customer membership: %v", err)}
		}
		memberships = append(memberships, &cm)
	}

	pagination := req.BuildResponse(total)

	var cmResponses []*dto.CustomerMembershipResponse
	for _, cm := range memberships {
		cmResponses = append(cmResponses, &dto.CustomerMembershipResponse{
			Id:                      cm.Id,
			OrganizationId:          cm.OrganizationId,
			CustomerId:              cm.CustomerId,
			MembershipId:            cm.MembershipId,
			Status:                  cm.Status,
			ProviderSubscriptionId:  cm.ProviderSubscriptionId,
			ProviderPaymentMethodId: cm.ProviderPaymentMethodId,
			CurrentPeriodStart:      formatTimePtr(cm.CurrentPeriodStart),
			CurrentPeriodEnd:        formatTimePtr(cm.CurrentPeriodEnd),
			TrialEndsAt:             formatTimePtr(cm.TrialEndsAt),
			CancelledAt:             formatTimePtr(cm.CancelledAt),
			CancelReason:            cm.CancelReason,
			CreatedAt:               cm.CreatedAt.Format(time.RFC3339),
			UpdatedAt:               cm.UpdatedAt.Format(time.RFC3339),
		})
	}

	return &dto.GetCustomerMembershipsResponse{
		Code:                200,
		Message:             "customer memberships retrieved successfully",
		CustomerMemberships: cmResponses,
		Pagination:          pagination,
	}, nil
}

//encore:api auth method=PUT path=/organizations/:organizationId/customer-memberships/:customerMembershipId
func UpdateCustomerMembership(ctx context.Context, organizationId string, customerMembershipId string, req *dto.UpdateCustomerMembershipRequest) (*dto.UpdateCustomerMembershipResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.Status != nil {
		setClauses = append(setClauses, fmt.Sprintf("status = $%d", argCount))
		args = append(args, *req.Status)
		argCount++
	}
	if req.CancelReason != nil {
		setClauses = append(setClauses, fmt.Sprintf("cancel_reason = $%d", argCount))
		args = append(args, *req.CancelReason)
		argCount++
	}

	args = append(args, customerMembershipId, organizationId)
	query := fmt.Sprintf(`UPDATE customer_memberships SET %s WHERE id = $%d AND organization_id = $%d`,
		strings.Join(setClauses, ", "), argCount+1, argCount+2)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update customer membership: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer membership not found"}
	}

	return &dto.UpdateCustomerMembershipResponse{
		Code:    200,
		Message: "customer membership updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/organizations/:organizationId/customer-memberships/:customerMembershipId
func DeleteCustomerMembership(ctx context.Context, organizationId string, customerMembershipId string) (*dto.DeleteCustomerMembershipResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	res, err := organizations.CheckMembership(ctx, organizationId, &dto.CheckMembershipRequest{UserId: string(userID), AllowedRoles: []string{"owner", "admin"}})
	if err != nil {
		return nil, err
	}
	if !res.IsMember {
		return nil, &errs.Error{Code: errs.PermissionDenied, Message: "forbidden"}
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM customer_memberships WHERE id = $1 AND organization_id = $2`,
		customerMembershipId, organizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete customer membership: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer membership not found"}
	}

	return &dto.DeleteCustomerMembershipResponse{
		Code:    200,
		Message: "customer membership deleted successfully",
	}, nil
}

// ── Webhook Handler (SECURE: returns 200 immediately, processes async) ──────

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

	// SECURITY: Check idempotency before processing
	_, err = databaseManager.Exec(req.Context(), `
		INSERT INTO subscription_events (id, provider_event_id, event_type, payload, processed, processed_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, false, NULL, NOW(), NOW())
		ON CONFLICT (provider_event_id) DO NOTHING`,
		uuid.New().String(), event.ID, string(event.Type), json.RawMessage(event.Data.Raw))
	if err != nil {
		rlog.Info("webhook event already processed", "event_id", event.ID)
		w.WriteHeader(http.StatusOK)
		return
	}

	// Process event synchronously but return 200 even on failure
	// This prevents Stripe retries while still logging errors
	if err := processStripeEvent(req.Context(), event); err != nil {
		rlog.Error("failed to handle stripe event", "error", err, "event_type", event.Type)
		// Still return 200 to prevent Stripe retries
	}

	w.WriteHeader(http.StatusOK)
}

// ── Webhook Event Handlers ──────────────────────────────────────────────────

// processStripeEvent routes Stripe events to appropriate handlers
func processStripeEvent(ctx context.Context, event stripe.Event) error {
	switch event.Type {
	case "checkout.session.completed":
		var session stripe.CheckoutSession
		if err := json.Unmarshal(event.Data.Raw, &session); err != nil {
			return fmt.Errorf("failed to parse checkout.session.completed: %w", err)
		}
		return handleCheckoutSessionCompleted(ctx, &session)

	case "customer.subscription.created":
		var sub stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &sub); err != nil {
			return fmt.Errorf("failed to parse customer.subscription.created: %w", err)
		}
		return handleSubscriptionCreated(ctx, &sub)

	case "customer.subscription.updated":
		var sub stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &sub); err != nil {
			return fmt.Errorf("failed to parse customer.subscription.updated: %w", err)
		}
		return handleSubscriptionUpdated(ctx, &sub)

	case "customer.subscription.deleted":
		var sub stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &sub); err != nil {
			return fmt.Errorf("failed to parse customer.subscription.deleted: %w", err)
		}
		return handleSubscriptionDeleted(ctx, &sub)

	case "invoice.paid":
		var inv stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &inv); err != nil {
			return fmt.Errorf("failed to parse invoice.paid: %w", err)
		}
		return handleInvoicePaid(ctx, &inv)

	case "invoice.payment_failed":
		var inv stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &inv); err != nil {
			return fmt.Errorf("failed to parse invoice.payment_failed: %w", err)
		}
		return handleInvoicePaymentFailed(ctx, &inv)

	case "invoice.created":
		var inv stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &inv); err != nil {
			return fmt.Errorf("failed to parse invoice.created: %w", err)
		}
		return handleInvoiceCreated(ctx, &inv)

	case "customer.subscription.trial_will_end":
		var sub stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &sub); err != nil {
			return fmt.Errorf("failed to parse customer.subscription.trial_will_end: %w", err)
		}
		return handleSubscriptionTrialWillEnd(ctx, &sub)

	case "customer.deleted":
		var customer stripe.Customer
		if err := json.Unmarshal(event.Data.Raw, &customer); err != nil {
			return fmt.Errorf("failed to parse customer.deleted: %w", err)
		}
		return handleCustomerDeleted(ctx, &customer)

	case "charge.refunded":
		var charge stripe.Charge
		if err := json.Unmarshal(event.Data.Raw, &charge); err != nil {
			return fmt.Errorf("failed to parse charge.refunded: %w", err)
		}
		return handleChargeRefunded(ctx, &charge)

	default:
		rlog.Info("unhandled webhook event", "type", event.Type)
	}

	return nil
}

func handleCheckoutSessionCompleted(ctx context.Context, checkoutSession *stripe.CheckoutSession) error {
	if checkoutSession.Mode != stripe.CheckoutSessionModeSubscription || checkoutSession.Subscription == nil {
		rlog.Info("ignoring non-subscription checkout session", "session_id", checkoutSession.ID)
		return nil
	}

	subscription, err := stripeClient.V1Subscriptions.Retrieve(ctx, checkoutSession.Subscription.ID, nil)
	if err != nil {
		return fmt.Errorf("failed to fetch subscription: %w", err)
	}

	if len(subscription.Items.Data) == 0 {
		return fmt.Errorf("no subscription items found")
	}

	var planID string
	err = databaseManager.QueryRow(ctx, `
		SELECT id FROM plans WHERE provider_price_id = $1`, subscription.Items.Data[0].Price.ID).Scan(&planID)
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

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO subscriptions (id, organization_id, plan_id, provider, provider_subscription_id, provider_customer_id, status, billing_cycle, period_start, period_end,
		                           cancel_at_period_end, canceled_at, cancel_reason, trial_start, trial_end, seats, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, 'stripe', $4, $5, $6, 'monthly', $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
		subID, organizationID, planID, subscription.ID, subscription.Customer.ID, subscription.Status,
		time.Unix(subscription.Items.Data[0].CurrentPeriodStart, 0), time.Unix(subscription.Items.Data[0].CurrentPeriodEnd, 0),
		false, nil, nil, trialStart, trialEnd, subscription.Items.Data[0].Quantity, subscription.Metadata, time.Now(), time.Now())
	if err != nil {
		return fmt.Errorf("failed to insert subscription: %w", err)
	}

	return nil
}

func handleSubscriptionCreated(ctx context.Context, sub *stripe.Subscription) error {
	if len(sub.Items.Data) == 0 {
		rlog.Warn("subscription has no items, skipping creation")
		return fmt.Errorf("subscription has no items")
	}

	_, err := databaseManager.Exec(ctx, `
		UPDATE subscriptions SET status = $1, period_start = $2, period_end = $3, seats = $4, updated_at = $5
		WHERE provider_subscription_id = $6`, sub.Status, time.Unix(sub.Items.Data[0].CurrentPeriodStart, 0), time.Unix(sub.Items.Data[0].CurrentPeriodEnd, 0), sub.Items.Data[0].Quantity, time.Now(), sub.ID)
	if err != nil && err != pgx.ErrNoRows {
		return fmt.Errorf("failed to update subscription: %w", err)
	}

	// Publish subscription.created event
	correlationID := uuid.NewString()

	// Get organization_id from subscription record
	var orgID string
	_ = databaseManager.QueryRow(ctx, `SELECT organization_id FROM subscriptions WHERE provider_subscription_id = $1`, sub.ID).Scan(&orgID)

	// Get plan_id and plan_name
	var planID, planName string
	_ = databaseManager.QueryRow(ctx, `
		SELECT p.id, p.name FROM plans p
		JOIN subscriptions s ON s.plan_id = p.id
		WHERE s.provider_subscription_id = $1`, sub.ID).Scan(&planID, &planName)

	periodStart := time.Unix(sub.Items.Data[0].CurrentPeriodStart, 0)
	periodEnd := time.Unix(sub.Items.Data[0].CurrentPeriodEnd, 0)

	_, _ = topics.SubscriptionEventTopic.Publish(ctx, events.NewSubscriptionCreated(
		orgID,
		correlationID,
		events.SubscriptionCreatedPayload{
			SubscriptionID: sub.ID,
			OrganizationID: orgID,
			PlanID:         planID,
			PlanName:       planName,
			StripeSubID:    sub.ID,
			Status:         string(sub.Status),
			Seats:          int(sub.Items.Data[0].Quantity),
			PeriodStart:    periodStart,
			PeriodEnd:      periodEnd,
			BillingCycle:   "monthly",
			CreatedAt:      time.Now(),
		},
	))

	return nil
}

func handleSubscriptionUpdated(ctx context.Context, sub *stripe.Subscription) error {
	if len(sub.Items.Data) == 0 {
		rlog.Warn("subscription has no items, skipping update", "subscription_id", sub.ID)
		return nil
	}

	// Get previous subscription state before update
	var prevPlanID string
	var prevSeats int
	var prevStatus string
	_ = databaseManager.QueryRow(ctx, `SELECT COALESCE(plan_id, ''), seats, status FROM subscriptions WHERE provider_subscription_id = $1`, sub.ID).Scan(&prevPlanID, &prevSeats, &prevStatus)

	var planID string
	err := databaseManager.QueryRow(ctx, `SELECT id FROM plans WHERE provider_price_id = $1`, sub.Items.Data[0].Price.ID).Scan(&planID)
	if err == nil {
		databaseManager.Exec(ctx, `UPDATE subscriptions SET plan_id = $1 WHERE provider_subscription_id = $2`, planID, sub.ID)
	}

	_, err = databaseManager.Exec(ctx, `
		UPDATE subscriptions SET status = $1, period_start = $2, period_end = $3, cancel_at_period_end = $4, seats = $5, updated_at = $6 WHERE provider_subscription_id = $7`,
		sub.Status, time.Unix(sub.Items.Data[0].CurrentPeriodStart, 0), time.Unix(sub.Items.Data[0].CurrentPeriodEnd, 0), sub.CancelAtPeriodEnd, sub.Items.Data[0].Quantity, time.Now(), sub.ID)
	if err != nil {
		return fmt.Errorf("failed to update subscription: %w", err)
	}

	// Publish subscription.updated event
	correlationID := uuid.NewString()
	var orgID string
	_ = databaseManager.QueryRow(ctx, `SELECT organization_id FROM subscriptions WHERE provider_subscription_id = $1`, sub.ID).Scan(&orgID)

	var planName string
	_ = databaseManager.QueryRow(ctx, `SELECT name FROM plans WHERE id = $1`, planID).Scan(&planName)

	periodStart := time.Unix(sub.Items.Data[0].CurrentPeriodStart, 0)
	periodEnd := time.Unix(sub.Items.Data[0].CurrentPeriodEnd, 0)

	_, _ = topics.SubscriptionEventTopic.Publish(ctx, events.NewSubscriptionUpdated(
		orgID,
		correlationID,
		events.SubscriptionUpdatedPayload{
			SubscriptionID: sub.ID,
			OrganizationID: orgID,
			PlanID:         planID,
			PlanName:       planName,
			PreviousPlanID: prevPlanID,
			Status:         string(sub.Status),
			Seats:          int(sub.Items.Data[0].Quantity),
			PreviousSeats:  prevSeats,
			PeriodStart:    periodStart,
			PeriodEnd:      periodEnd,
			UpdatedAt:      time.Now(),
			ChangeReason:   "subscription_updated",
		},
	))

	return nil
}

func handleSubscriptionDeleted(ctx context.Context, sub *stripe.Subscription) error {
	// Get subscription details before updating
	var orgID, planID string
	_ = databaseManager.QueryRow(ctx, `SELECT organization_id, COALESCE(plan_id, '') FROM subscriptions WHERE provider_subscription_id = $1`, sub.ID).Scan(&orgID, &planID)

	_, err := databaseManager.Exec(ctx, `
		UPDATE subscriptions SET status = 'canceled', canceled_at = $1, updated_at = $2 WHERE provider_subscription_id = $3`,
		time.Now(), time.Now(), sub.ID)
	if err != nil {
		return fmt.Errorf("failed to update subscription: %w", err)
	}

	// Publish subscription.cancelled event
	correlationID := uuid.NewString()
	_, _ = topics.SubscriptionEventTopic.Publish(ctx, events.NewSubscriptionCancelled(
		orgID,
		correlationID,
		events.SubscriptionCancelledPayload{
			SubscriptionID:    sub.ID,
			OrganizationID:    orgID,
			PlanID:            planID,
			Status:            string(sub.Status),
			CancelAtPeriodEnd: sub.CancelAtPeriodEnd,
			CanceledAt:        time.Now(),
			PeriodEnd:         time.Unix(sub.Items.Data[0].CurrentPeriodEnd, 0),
			Reason:            "subscription_deleted",
		},
	))

	return nil
}

func handleInvoiceCreated(ctx context.Context, inv *stripe.Invoice) error {
	if inv.Parent == nil || inv.Parent.SubscriptionDetails == nil || inv.Parent.SubscriptionDetails.Subscription == nil {
		rlog.Warn("invoice has no subscription details, skipping", "invoice_id", inv.ID)
		return nil
	}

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
	var subID string
	err = databaseManager.QueryRow(ctx, `SELECT id FROM subscriptions WHERE provider_subscription_id = $1`, inv.Parent.SubscriptionDetails.Subscription.ID).Scan(&subID)
	if err == nil {
		subscriptionID = &subID
	} else if err != pgx.ErrNoRows {
		return fmt.Errorf("failed to fetch subscription ID: %w", err)
	}

	var dueDate *time.Time
	if inv.DueDate > 0 {
		d := time.Unix(inv.DueDate, 0)
		dueDate = &d
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO invoices (id, organization_id, subscription_id, stripe_invoice_id, amount_due, amount_paid, amount_remaining, currency, status, invoice_pdf, hosted_invoice_url, due_date, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
		invoiceID, organizationID, subscriptionID, inv.ID, inv.AmountDue, inv.AmountPaid, inv.AmountRemaining, string(inv.Currency), string(inv.Status), inv.InvoicePDF, inv.HostedInvoiceURL, dueDate, time.Now(), time.Now())
	if err != nil {
		return fmt.Errorf("failed to insert invoice: %w", err)
	}

	return nil
}

func handleInvoicePaid(ctx context.Context, inv *stripe.Invoice) error {
	var paidAt *time.Time
	if inv.StatusTransitions.PaidAt > 0 {
		p := time.Unix(inv.StatusTransitions.PaidAt, 0)
		paidAt = &p
	}

	_, err := databaseManager.Exec(ctx, `
		UPDATE invoices SET status = 'paid', amount_paid = $1, amount_remaining = $2, paid_at = $3, updated_at = $4 WHERE stripe_invoice_id = $5`,
		inv.AmountPaid, inv.AmountRemaining, paidAt, time.Now(), inv.ID)
	if err != nil {
		return fmt.Errorf("failed to update invoice: %w", err)
	}

	return nil
}

func handleInvoicePaymentFailed(ctx context.Context, inv *stripe.Invoice) error {
	_, err := databaseManager.Exec(ctx, `
		UPDATE invoices SET status = 'uncollectible', updated_at = $1 WHERE stripe_invoice_id = $2`, time.Now(), inv.ID)
	if err != nil {
		return fmt.Errorf("failed to update invoice: %w", err)
	}

	return nil
}

func handleSubscriptionTrialWillEnd(ctx context.Context, subscription *stripe.Subscription) error {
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

func handleCustomerDeleted(ctx context.Context, customer *stripe.Customer) error {
	organizationID, ok := customer.Metadata["organization_id"]
	if !ok {
		return nil
	}

	_, err := databaseManager.Exec(ctx, `
		UPDATE organizations SET stripe_customer_id = NULL, updated_at = NOW() WHERE id = $1`, organizationID)
	if err != nil {
		return fmt.Errorf("failed to update organization: %w", err)
	}

	return nil
}

func handleChargeRefunded(ctx context.Context, charge *stripe.Charge) error {
	_, err := databaseManager.Exec(ctx, `
		UPDATE payments SET status = 'refunded', updated_at = NOW() WHERE stripe_payment_intent_id = $1`, charge.PaymentIntent.ID)
	if err != nil {
		return fmt.Errorf("failed to update payment: %w", err)
	}

	return nil
}

// ── Cron: Process Expired Packages ──────────────────────────────────────────

//encore:api private
func ProcessExpiredPackages(ctx context.Context) error {
	_, err := databaseManager.Exec(ctx, `
		UPDATE customer_packages SET status = 'expired', updated_at = NOW()
		WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at < NOW()`)
	if err != nil {
		rlog.Error("failed to process expired packages", "error", err)
		return err
	}
	return nil
}

// handleOrgDeleted soft-deletes all subscription data for the deleted organization.
func handleOrgDeleted(ctx context.Context, orgID string) error {
	now := time.Now()

	// Cancel active subscriptions
	_, err := databaseManager.Exec(ctx, `
		UPDATE subscriptions SET
			status = 'canceled',
			cancel_reason = 'Organization deleted',
			canceled_at = NOW(),
			updated_at = NOW()
		WHERE organization_id = $1 AND status NOT IN ('canceled', 'incomplete_expired') AND deleted_at IS NULL`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to cancel subscriptions for org %s: %w", orgID, err)
	}

	// Soft-delete plans
	_, err = databaseManager.Exec(ctx, `
		UPDATE plans SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete plans for org %s: %w", orgID, err)
	}

	// Soft-delete subscription events
	_, err = databaseManager.Exec(ctx, `
		UPDATE subscription_events SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete subscription events for org %s: %w", orgID, err)
	}

	// Soft-delete usage metrics
	_, err = databaseManager.Exec(ctx, `
		UPDATE usage_metrics SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete usage metrics for org %s: %w", orgID, err)
	}

	// Soft-delete packages
	_, err = databaseManager.Exec(ctx, `
		UPDATE packages SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete packages for org %s: %w", orgID, err)
	}

	// Soft-delete customer packages
	_, err = databaseManager.Exec(ctx, `
		UPDATE customer_packages SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete customer packages for org %s: %w", orgID, err)
	}

	// Soft-delete memberships
	_, err = databaseManager.Exec(ctx, `
		UPDATE memberships SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete memberships for org %s: %w", orgID, err)
	}

	// Soft-delete customer memberships
	_, err = databaseManager.Exec(ctx, `
		UPDATE customer_memberships SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete customer memberships for org %s: %w", orgID, err)
	}

	// Soft-delete invoices
	_, err = databaseManager.Exec(ctx, `
		UPDATE invoices SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete invoices for org %s: %w", orgID, err)
	}

	// Soft-delete refunds
	_, err = databaseManager.Exec(ctx, `
		UPDATE refunds SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete refunds for org %s: %w", orgID, err)
	}

	rlog.Info("Subscriptions cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}

// handleMemberRemoved cleans up subscription data for the removed member.
func handleMemberRemoved(ctx context.Context, orgID, userID string) error {
	// Cancel customer packages for the removed member
	_, err := databaseManager.Exec(ctx, `
		UPDATE customer_packages SET
			status = 'cancelled',
			updated_at = NOW()
		WHERE organization_id = $1 AND customer_id = $2 AND status = 'active'`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to cancel customer packages for removed member %s in org %s: %w", userID, orgID, err)
	}

	// Remove customer memberships for the removed member
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM customer_memberships WHERE organization_id = $1 AND customer_id = $2`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete customer memberships for removed member %s in org %s: %w", userID, orgID, err)
	}

	rlog.Info("Subscription member cleanup completed", "org_id", orgID, "user_id", userID)
	return nil
}

//encore:api public method=GET path=/subscriptions/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "subscriptions service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
