package subscriptions

import (
	"context"
	"time"

	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/errs"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/sqldb"
)

// SchedulingEventConsumer subscribes to scheduling events to track usage
var _ = pubsub.NewSubscription(topics.SchedulingEventTopic, "track-subscription-usage", pubsub.SubscriptionConfig[*events.SchedulingEvent]{
	Handler: handleSchedulingEvent,
})

// handleSchedulingEvent processes scheduling events to update usage metrics
func handleSchedulingEvent(ctx context.Context, event *events.SchedulingEvent) error {
	switch {
	case event.AppointmentBooked != nil:
		return handleAppointmentBooked(ctx, event)
	case event.AppointmentCancelled != nil:
		return handleAppointmentCancelled(ctx, event)
	default:
		rlog.Debug("unhandled scheduling event type", "event_type", event.EventType)
		return nil
	}
}

// handleAppointmentBooked increments the bookings_per_month usage metric
func handleAppointmentBooked(ctx context.Context, event *events.SchedulingEvent) error {
	if event == nil || event.AppointmentBooked == nil {
		return nil
	}

	// Get organization ID from base event
	orgID := event.OrganizationID
	if orgID == "" {
		rlog.Warn("appointment booked event missing organization_id")
		return nil
	}

	// Calculate the current billing period (month)
	periodStart := time.Now().Truncate(24*time.Hour).AddDate(0, 0, -time.Now().Day()+1)
	periodEnd := periodStart.AddDate(0, 1, -1)

	// Try to insert/update usage metric
	_, err := databaseManager.Exec(ctx, `
		INSERT INTO usage_metrics (organization_id, metric_key, period_start, period_end, value, subscription_id)
		VALUES ($1, 'bookings_per_month', $2, $3, 1, 
			(SELECT id FROM subscriptions WHERE organization_id = $1 AND status IN ('active', 'trialing') AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1))
		ON CONFLICT (organization_id, metric_key, period_start)
		DO UPDATE SET value = usage_metrics.value + 1, updated_at = NOW()`,
		orgID, periodStart, periodEnd)

	if err != nil {
		rlog.Error("failed to increment bookings usage", "error", err, "organization_id", orgID)
		return errs.B().Code(errs.Internal).Msg("failed to update usage").Err()
	}

	rlog.Debug("incremented bookings usage", "organization_id", orgID, "period_start", periodStart)
	return nil
}

// handleAppointmentCancelled may need to decrement usage (optional - depends on business rules)
func handleAppointmentCancelled(ctx context.Context, event *events.SchedulingEvent) error {
	if event == nil || event.AppointmentCancelled == nil {
		return nil
	}

	// For now, we don't decrement bookings on cancellation
	// This is a business decision - some bookings may still count
	rlog.Debug("appointment cancelled - not decrementing usage", "appointment_id", event.AppointmentCancelled.AppointmentID)
	return nil
}

// recordUsageChange records a change in usage for audit purposes
func recordUsageChange(ctx context.Context, orgID, metricKey string, oldValue, newValue int) error {
	_, err := databaseManager.Exec(ctx, `
		INSERT INTO subscription_changes (subscription_id, organization_id, change_type, field_changed, old_value, new_value, created_at)
		SELECT id, $1, 'updated', $2, $3, $4, NOW()
		FROM subscriptions 
		WHERE organization_id = $1 AND status IN ('active', 'trialing') AND deleted_at IS NULL 
		ORDER BY created_at DESC LIMIT 1`,
		orgID, metricKey, oldValue, newValue)

	if err != nil && err != sqldb.ErrNoRows {
		rlog.Error("failed to record usage change", "error", err, "organization_id", orgID)
		return err
	}

	return nil
}
