package subscriptions

import (
	"context"
	"time"

	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/rlog"
	"github.com/google/uuid"
)

// publishSubscriptionCreated publishes a subscription created event
func publishSubscriptionCreated(ctx context.Context, sub *entities.Subscription, planName string, billingCycle string) error {
	orgID := sub.OrganizationId
	event := events.NewSubscriptionCreated(orgID, uuid.New().String(), events.SubscriptionCreatedPayload{
		SubscriptionID: sub.Id,
		OrganizationID: sub.OrganizationId,
		PlanID:         sub.PlanId,
		PlanName:       planName,
		StripeSubID:    sub.StripeSubscriptionId,
		Status:         sub.Status,
		Seats:          sub.Seats,
		PeriodStart:    sub.PeriodStart,
		PeriodEnd:      sub.PeriodEnd,
		TrialStart:     sub.TrialStart,
		TrialEnd:       sub.TrialEnd,
		BillingCycle:   billingCycle,
		CreatedAt:      time.Now(),
	})

	if _, err := topics.SubscriptionEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish subscription created event", "error", err, "subscription_id", sub.Id)
		return err
	}

	rlog.Info("published subscription created event", "subscription_id", sub.Id, "organization_id", orgID)
	return nil
}

// publishSubscriptionUpdated publishes a subscription updated event
func publishSubscriptionUpdated(ctx context.Context, sub *entities.Subscription, previousStatus, previousSeats int, planName, previousPlanName, changeReason string) error {
	orgID := sub.OrganizationId
	event := events.NewSubscriptionUpdated(orgID, uuid.New().String(), events.SubscriptionUpdatedPayload{
		SubscriptionID:   sub.Id,
		OrganizationID:   sub.OrganizationId,
		PlanID:           sub.PlanId,
		PlanName:         planName,
		PreviousPlanID:   sub.PlanId,
		PreviousPlanName: previousPlanName,
		Status:           sub.Status,
		Seats:            sub.Seats,
		PreviousSeats:    previousSeats,
		PeriodStart:      sub.PeriodStart,
		PeriodEnd:        sub.PeriodEnd,
		UpdatedAt:        time.Now(),
		ChangeReason:     changeReason,
	})

	if _, err := topics.SubscriptionEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish subscription updated event", "error", err, "subscription_id", sub.Id)
		return err
	}

	rlog.Info("published subscription updated event", "subscription_id", sub.Id, "organization_id", orgID)
	return nil
}

// publishSubscriptionPaused publishes a subscription paused event
func publishSubscriptionPaused(ctx context.Context, sub *entities.Subscription, reason string) error {
	orgID := sub.OrganizationId
	var pauseExpiresAt *time.Time
	if sub.PausedAt != nil {
		pauseExpiresAt = sub.PausedAt
	}

	event := events.NewSubscriptionPaused(orgID, uuid.New().String(), events.SubscriptionPausedPayload{
		SubscriptionID:   sub.Id,
		OrganizationID:   sub.OrganizationId,
		PlanID:           sub.PlanId,
		Status:           sub.Status,
		PauseEffectiveAt: time.Now(),
		PauseExpiresAt:   pauseExpiresAt,
		Reason:           reason,
		PausedAt:         time.Now(),
	})

	if _, err := topics.SubscriptionEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish subscription paused event", "error", err, "subscription_id", sub.Id)
		return err
	}

	rlog.Info("published subscription paused event", "subscription_id", sub.Id, "organization_id", orgID)
	return nil
}

// publishSubscriptionResumed publishes a subscription resumed event
func publishSubscriptionResumed(ctx context.Context, sub *entities.Subscription) error {
	orgID := sub.OrganizationId
	event := events.NewSubscriptionResumed(orgID, uuid.New().String(), events.SubscriptionResumedPayload{
		SubscriptionID:  sub.Id,
		OrganizationID:  sub.OrganizationId,
		PlanID:          sub.PlanId,
		Status:          sub.Status,
		ResumedAt:       time.Now(),
		NextBillingDate: sub.PeriodEnd,
		Reason:          "manual_resume",
	})

	if _, err := topics.SubscriptionEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish subscription resumed event", "error", err, "subscription_id", sub.Id)
		return err
	}

	rlog.Info("published subscription resumed event", "subscription_id", sub.Id, "organization_id", orgID)
	return nil
}

// publishSubscriptionCancelled publishes a subscription cancelled event
func publishSubscriptionCancelled(ctx context.Context, sub *entities.Subscription, reason string) error {
	orgID := sub.OrganizationId
	event := events.NewSubscriptionCancelled(orgID, uuid.New().String(), events.SubscriptionCancelledPayload{
		SubscriptionID:    sub.Id,
		OrganizationID:    sub.OrganizationId,
		PlanID:            sub.PlanId,
		Status:            sub.Status,
		CancelAtPeriodEnd: sub.CancelAtPeriodEnd,
		CanceledAt:        time.Now(),
		PeriodEnd:         sub.PeriodEnd,
		Reason:            reason,
	})

	if _, err := topics.SubscriptionEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish subscription cancelled event", "error", err, "subscription_id", sub.Id)
		return err
	}

	rlog.Info("published subscription cancelled event", "subscription_id", sub.Id, "organization_id", orgID)
	return nil
}

// getPlanName fetches the plan name by ID
func getPlanName(ctx context.Context, planID string) (string, error) {
	var planName string
	err := databaseManager.QueryRow(ctx, `SELECT name FROM plans WHERE id = $1 AND deleted_at IS NULL`, planID).Scan(&planName)
	if err != nil {
		return "", err
	}
	return planName, nil
}
