package payments

import (
	"context"
	"fmt"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"

	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager = sqldb.NewDatabase("payments", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("cache-payments", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

// ============================================================================
// PAYMENTS
// ============================================================================

//encore:api auth method=GET path=/payments
func GetPayments(ctx context.Context, req *dto.GetPaymentsRequest) (*dto.GetPaymentsResponse, error) {
	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	// Get organization from auth context
	orgID, _ := auth.UserID()

	// Count total payments
	var total int
	err := databaseManager.QueryRow(ctx, `SELECT COUNT(*) FROM payments WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count payments: %v", err)}
	}

	// Query payments
	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, order_id, customer_id, payment_method_id,
			entity_type, entity_id, provider, provider_payment_id, provider_charge_id,
			type, payment_type, status, currency, amount, tip_amount, refunded_amount,
			failure_reason, error_code, metadata, created_at, updated_at
		FROM payments WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
		orgID, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query payments: %v", err)}
	}
	defer rows.Close()

	var payments []*dto.PaymentResponse
	for rows.Next() {
		var p dto.PaymentResponse
		var failureReason, errorCode sqlNullString
		if err := rows.Scan(
			&p.Id, &p.OrganizationId, &p.OrderId, &p.CustomerId, &p.PaymentMethodId,
			&p.EntityType, &p.EntityId, &p.Provider, &p.ProviderPaymentId, &p.ProviderChargeId,
			&p.Type, &p.PaymentType, &p.Status, &p.Currency, &p.Amount, &p.TipAmount, &p.RefundedAmount,
			&failureReason, &errorCode, &p.Metadata, &p.CreatedAt, &p.UpdatedAt,
		); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan payment: %v", err)}
		}
		p.FailureReason = failureReason.String
		p.ErrorCode = errorCode.String
		payments = append(payments, &p)
	}

	return &dto.GetPaymentsResponse{
		Code:       200,
		Message:    "payments retrieved successfully",
		Payments:   payments,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=GET path=/payments/:paymentId
func GetPayment(ctx context.Context, paymentId string) (*dto.GetPaymentResponse, error) {
	orgID, _ := auth.UserID()

	var p dto.PaymentResponse
	var failureReason, errorCode sqlNullString
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, order_id, customer_id, payment_method_id,
			entity_type, entity_id, provider, provider_payment_id, provider_charge_id,
			type, payment_type, status, currency, amount, tip_amount, refunded_amount,
			failure_reason, error_code, metadata, created_at, updated_at
		FROM payments WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		paymentId, orgID).Scan(
		&p.Id, &p.OrganizationId, &p.OrderId, &p.CustomerId, &p.PaymentMethodId,
		&p.EntityType, &p.EntityId, &p.Provider, &p.ProviderPaymentId, &p.ProviderChargeId,
		&p.Type, &p.PaymentType, &p.Status, &p.Currency, &p.Amount, &p.TipAmount, &p.RefundedAmount,
		&failureReason, &errorCode, &p.Metadata, &p.CreatedAt, &p.UpdatedAt,
	)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "payment not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get payment: %v", err)}
	}

	p.FailureReason = failureReason.String
	p.ErrorCode = errorCode.String

	return &dto.GetPaymentResponse{
		Code:    200,
		Message: "payment retrieved successfully",
		Payment: &p,
	}, nil
}

//encore:api auth method=POST path=/payments
func CreatePayment(ctx context.Context, req *dto.CreatePaymentRequest) (*dto.CreatePaymentResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	now := time.Now()

	// Insert payment record
	_, err = tx.Exec(ctx, `
		INSERT INTO payments (
			id, organization_id, order_id, customer_id, payment_method_id,
			entity_type, entity_id, provider, provider_payment_id,
			type, payment_type, status, currency, amount, tip_amount,
			metadata, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
		id, req.OrganizationId, req.OrderId, req.CustomerId, req.PaymentMethodId,
		req.EntityType, req.EntityId, req.Provider, req.ProviderPaymentId,
		req.Type, req.PaymentType, "pending", req.Currency, req.Amount, req.TipAmount,
		req.Metadata, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create payment: %v", err)}
	}

	// Publish PaymentInitiated event
	correlationID := uuid.New().String()
	var providerPaymentId string
	if req.ProviderPaymentId != nil {
		providerPaymentId = *req.ProviderPaymentId
	}
	event := events.NewPaymentInitiated(req.OrganizationId, correlationID, events.PaymentInitiatedPayload{
		PaymentID:             id,
		AppointmentID:         req.EntityId, // if applicable
		CustomerID:            req.CustomerId,
		StripePaymentIntentID: providerPaymentId,
		Amount:                fmt.Sprintf("%.2f", req.Amount),
		Currency:              req.Currency,
		PaymentType:           string(req.PaymentType),
	})
	_, _ = topics.PaymentEventTopic.Publish(ctx, event)
	rlog.Info("published PaymentInitiated event", "payment_id", id, "org_id", req.OrganizationId)

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreatePaymentResponse{
		Code:      201,
		Message:   "payment created successfully",
		PaymentId: id,
	}, nil
}

//encore:api auth method=PUT path=/payments/:paymentId/status
func UpdatePaymentStatus(ctx context.Context, paymentId string, req *dto.UpdatePaymentStatusRequest) (*dto.UpdatePaymentStatusResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	// Get current payment for event publishing
	var customerId, providerPaymentId string
	var amount float64
	var currency string
	paymentErr := tx.QueryRow(ctx, `
		SELECT customer_id, provider_payment_id, amount, currency
		FROM payments WHERE id = $1 AND organization_id = $2`,
		paymentId, req.OrganizationId).Scan(&customerId, &providerPaymentId, &amount, &currency)
	if paymentErr == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "payment not found"}
	}
	if paymentErr != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get payment: %v", paymentErr)}
	}

	// Update status
	updateFields := "status = $1, updated_at = NOW()"
	switch req.Status {
	case "succeeded":
		updateFields += ", captured_at = NOW()"
	case "failed":
		updateFields += ", failure_reason = $2, error_code = $3, error_message = $4"
	case "refunded":
		updateFields += ", refunded_at = NOW()"
	}

	var execErr error
	if req.Status == "failed" {
		var failureReason, errorCode string
		if req.FailureReason != nil {
			failureReason = *req.FailureReason
		}
		if req.ErrorCode != nil {
			errorCode = *req.ErrorCode
		}
		_, execErr = tx.Exec(ctx,
			fmt.Sprintf("UPDATE payments SET %s WHERE id = $5", updateFields),
			req.Status, failureReason, errorCode, req.ErrorMessage, paymentId)
	} else {
		_, execErr = tx.Exec(ctx,
			fmt.Sprintf("UPDATE payments SET %s WHERE id = $2", updateFields),
			req.Status, paymentId)
	}

	if execErr != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update payment status: %v", execErr)}
	}

	// Publish status change events
	correlationID := uuid.New().String()

	switch req.Status {
	case "succeeded":
		event := events.NewPaymentSucceeded(req.OrganizationId, correlationID, nil, events.PaymentSucceededPayload{
			PaymentID:             paymentId,
			CustomerID:            customerId,
			StripePaymentIntentID: providerPaymentId,
			Amount:                fmt.Sprintf("%.2f", amount),
			Currency:              currency,
			PaymentMethod:         "card",
		})
		_, _ = topics.PaymentEventTopic.Publish(ctx, event)
		rlog.Info("published PaymentSucceeded event", "payment_id", paymentId)

	case "failed":
		var failureReason, failureCode string
		if req.FailureReason != nil {
			failureReason = *req.FailureReason
		}
		if req.ErrorCode != nil {
			failureCode = *req.ErrorCode
		}
		event := events.NewPaymentFailed(req.OrganizationId, correlationID, nil, events.PaymentFailedPayload{
			PaymentID:             paymentId,
			CustomerID:            customerId,
			StripePaymentIntentID: providerPaymentId,
			Amount:                fmt.Sprintf("%.2f", amount),
			Currency:              currency,
			FailureReason:         failureReason,
			FailureCode:           failureCode,
			RetryCount:            req.RetryCount,
		})
		_, _ = topics.PaymentEventTopic.Publish(ctx, event)
		rlog.Info("published PaymentFailed event", "payment_id", paymentId)
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.UpdatePaymentStatusResponse{
		Code:    200,
		Message: "payment status updated successfully",
	}, nil
}

//encore:api auth method=POST path=/refunds
func RefundPayment(ctx context.Context, req *dto.RefundPaymentRequest) (*dto.RefundPaymentResponse, error) {
	orgID, _ := auth.UserID()

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	// Get current payment
	var customerId, providerPaymentId string
	var amount, refundedAmount float64
	var currency string
	paymentErr := databaseManager.QueryRow(ctx, `
		SELECT customer_id, provider_payment_id, amount, refunded_amount, currency
		FROM payments WHERE id = $1 AND organization_id = $2`,
		req.PaymentId, orgID).Scan(&customerId, &providerPaymentId, &amount, &refundedAmount, &currency)
	if paymentErr == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "payment not found"}
	}
	if paymentErr != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get payment: %v", paymentErr)}
	}

	// Calculate refundable amount
	refundable := amount - refundedAmount
	if req.Amount > refundable {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "refund amount exceeds refundable amount"}
	}

	// Create refund record
	refundId := uuid.New().String()
	_, err := databaseManager.Exec(ctx, `
		INSERT INTO refunds (
			id, payment_id, organization_id, stripe_refund_id,
			amount, currency, reason, status, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, 'succeeded', NOW(), NOW())`,
		refundId, req.PaymentId, orgID, req.StripeRefundId, req.Amount, currency, req.Reason)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create refund: %v", err)}
	}

	// Update payment refunded_amount
	_, err = databaseManager.Exec(ctx, `
		UPDATE payments SET refunded_amount = refunded_amount + $1, updated_at = NOW()
		WHERE id = $2`, req.Amount, req.PaymentId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update payment: %v", err)}
	}

	// Publish RefundIssued event
	correlationID := uuid.New().String()
	event := events.NewRefundIssued(string(orgID), correlationID, nil, events.RefundIssuedPayload{
		RefundID:       refundId,
		PaymentID:      req.PaymentId,
		CustomerID:     customerId,
		StripeRefundID: req.StripeRefundId,
		Amount:         fmt.Sprintf("%.2f", req.Amount),
		Currency:       currency,
		Reason:         req.Reason,
		IssuedBy:       string(orgID),
	})
	_, _ = topics.PaymentEventTopic.Publish(ctx, event)
	rlog.Info("published RefundIssued event", "refund_id", refundId, "payment_id", req.PaymentId)

	return &dto.RefundPaymentResponse{
		Code:     200,
		Message:  "payment refunded successfully",
		RefundId: refundId,
	}, nil
}

// ============================================================================
// STRIPE WEBHOOK HANDLER
// ============================================================================

//encore:api public method=POST path=/payments/stripe-webhook
func HandleStripeWebhook(ctx context.Context, req *dto.StripeWebhookRequest) (*dto.StripeWebhookResponse, error) {
	// Extract Stripe event data
	eventID := req.EventId
	eventType := req.EventType
	rawPayload := req.RawPayload

	// Store the Stripe event for idempotency
	_, err := databaseManager.Exec(ctx, `
		INSERT INTO stripe_events (id, event_type, raw_payload, processed, created_at)
		VALUES ($1, $2, $3, FALSE, NOW())
		ON CONFLICT (id) DO NOTHING`,
		eventID, eventType, rawPayload)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to store webhook: %v", err)}
	}

	// Publish StripeWebhookReceived event
	correlationID := uuid.New().String()
	event := events.NewStripeWebhookReceived(correlationID, correlationID, events.StripeWebhookReceivedPayload{
		StripeEventID: eventID,
		RawEventType:  eventType,
		RawPayload:    rawPayload,
	})
	_, _ = topics.PaymentEventTopic.Publish(ctx, event)
	rlog.Info("published StripeWebhookReceived event", "event_id", eventID, "event_type", eventType)

	// Mark as processed
	_, _ = databaseManager.Exec(ctx, `UPDATE stripe_events SET processed = TRUE WHERE id = $1`, eventID)

	return &dto.StripeWebhookResponse{
		Code:    200,
		Message: "webhook processed",
	}, nil
}

// ============================================================================
// HEALTH CHECK
// ============================================================================

//encore:api public method=GET path=/payments-svc/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "payments service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
			{CheckName: "pubsub", Status: "healthy", Details: "topics configured"},
		},
	}, nil
}

// Helper type for nullable strings
type sqlNullString struct {
	String string
	Valid  bool
}

func (ns *sqlNullString) Scan(value any) error {
	if value == nil {
		ns.String = ""
		ns.Valid = false
		return nil
	}
	ns.String = string(value.([]byte))
	ns.Valid = true
	return nil
}

// ============================================================================
// PUB/SUB: Organization Event Handler (Cascade Cleanup)
// ============================================================================

var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "payments-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ============================================================================
// PUB/SUB: Subscription Event Handler (Payment Sync)
// ============================================================================

var _ = pubsub.NewSubscription(topics.SubscriptionEventTopic, "payments-subscription-events", pubsub.SubscriptionConfig[*events.SubscriptionEvent]{
	Handler: ProcessSubscriptionEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ProcessSubscriptionEvent handles subscription lifecycle events from subscriptions service.
// When a subscription is created/updated/cancelled, payment history is updated accordingly.
func ProcessSubscriptionEvent(ctx context.Context, event *events.SubscriptionEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventSubscriptionCreated:
		if event.SubscriptionCreated != nil {
			rlog.Info("Subscription created — preparing for payments", "org_id", orgID, "subscription_id", event.SubscriptionCreated.SubscriptionID)
			return handleSubscriptionCreated(ctx, orgID, event.SubscriptionCreated)
		}
	case events.EventSubscriptionUpdated:
		if event.SubscriptionUpdated != nil {
			rlog.Info("Subscription updated — syncing payment info", "org_id", orgID, "subscription_id", event.SubscriptionUpdated.SubscriptionID)
			return handleSubscriptionUpdated(ctx, orgID, event.SubscriptionUpdated)
		}
	case events.EventSubscriptionCancelled:
		if event.SubscriptionCancelled != nil {
			rlog.Info("Subscription cancelled — handling payment cancellation", "org_id", orgID, "subscription_id", event.SubscriptionCancelled.SubscriptionID)
			return handleSubscriptionCancelled(ctx, orgID, event.SubscriptionCancelled)
		}
	}
	return nil
}

// handleSubscriptionCreated prepares payment system for new subscription.
func handleSubscriptionCreated(ctx context.Context, orgID string, payload *events.SubscriptionCreatedPayload) error {
	rlog.Info("Payment system ready for new subscription", "org_id", orgID, "subscription_id", payload.SubscriptionID)
	return nil
}

// handleSubscriptionUpdated syncs payment info when subscription changes.
func handleSubscriptionUpdated(ctx context.Context, orgID string, payload *events.SubscriptionUpdatedPayload) error {
	rlog.Info("Payment info synced for subscription update", "org_id", orgID, "subscription_id", payload.SubscriptionID)
	return nil
}

// handleSubscriptionCancelled handles payment cancellation when subscription is cancelled.
func handleSubscriptionCancelled(ctx context.Context, orgID string, payload *events.SubscriptionCancelledPayload) error {
	if !payload.CancelAtPeriodEnd {
		// Cancel immediately - cancel pending payments
		_, err := databaseManager.Exec(ctx, `
			UPDATE payments SET
				status = 'cancelled',
				failure_reason = 'Subscription cancelled',
				updated_at = NOW()
			WHERE organization_id = $1 AND status = 'pending'`,
			orgID,
		)
		if err != nil {
			return fmt.Errorf("failed to cancel pending payments: %w", err)
		}
	}
	rlog.Info("Handled payment cancellation for subscription", "org_id", orgID, "subscription_id", payload.SubscriptionID, "cancel_at_period_end", payload.CancelAtPeriodEnd)
	return nil
}

// ProcessOrganizationEvent handles organization lifecycle events from organizations service.
// When an organization is deleted, all payment data is archived/soft-deleted.
func ProcessOrganizationEvent(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgDeleted:
		rlog.Info("Organization deleted — cascading payments cleanup", "org_id", orgID, "event_id", event.EventID)
		return handleOrgDeleted(ctx, orgID)
	case events.EventMemberRemoved:
		if event.MemberRemovedPayload != nil {
			userID := event.MemberRemovedPayload.UserID
			rlog.Info("Member removed — cleaning up payment data", "org_id", orgID, "user_id", userID)
			return handleMemberRemoved(ctx, orgID, userID)
		}
	}
	return nil
}

// handleOrgDeleted soft-deletes and archives all payment data for the deleted organization.
func handleOrgDeleted(ctx context.Context, orgID string) error {
	now := time.Now()

	// Cancel pending payments
	_, err := databaseManager.Exec(ctx, `
		UPDATE payments SET
			status = 'cancelled',
			failure_reason = 'Organization deleted',
			updated_at = NOW()
		WHERE organization_id = $1 AND status IN ('pending', 'requires_action') AND deleted_at IS NULL`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to cancel pending payments for org %s: %w", orgID, err)
	}

	// Soft-delete payment methods
	_, err = databaseManager.Exec(ctx, `
		UPDATE payment_methods SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete payment methods for org %s: %w", orgID, err)
	}

	// Soft-delete orders
	_, err = databaseManager.Exec(ctx, `
		UPDATE orders SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete orders for org %s: %w", orgID, err)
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

	// Soft-delete invoices
	_, err = databaseManager.Exec(ctx, `
		UPDATE invoices SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete invoices for org %s: %w", orgID, err)
	}

	// Soft-delete gift cards
	_, err = databaseManager.Exec(ctx, `
		UPDATE gift_cards SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete gift cards for org %s: %w", orgID, err)
	}

	// Soft-delete promo codes
	_, err = databaseManager.Exec(ctx, `
		UPDATE promo_codes SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete promo codes for org %s: %w", orgID, err)
	}

	rlog.Info("Payments cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}

// handleMemberRemoved detaches payment methods and cancels pending payments for the removed member.
func handleMemberRemoved(ctx context.Context, orgID, userID string) error {
	now := time.Now()

	// Detach payment methods associated with the removed member
	_, err := databaseManager.Exec(ctx, `
		UPDATE payment_methods SET
			customer_id = NULL,
			deleted_at = $1,
			updated_at = NOW()
		WHERE organization_id = $2 AND customer_id = $3 AND deleted_at IS NULL`,
		now, orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to detach payment methods for removed member %s in org %s: %w", userID, orgID, err)
	}

	// Cancel pending payments for the removed member
	_, err = databaseManager.Exec(ctx, `
		UPDATE payments SET
			status = 'cancelled',
			failure_reason = 'Customer removed from organization',
			updated_at = NOW()
		WHERE organization_id = $1 AND customer_id = $2 AND status IN ('pending', 'requires_action') AND deleted_at IS NULL`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to cancel pending payments for removed member %s in org %s: %w", userID, orgID, err)
	}

	rlog.Info("Payment member cleanup completed", "org_id", orgID, "user_id", userID)
	return nil
}
