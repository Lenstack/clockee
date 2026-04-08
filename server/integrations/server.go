package integrations

import (
	"context"
	"errors"
	"fmt"
	"time"

	"encore.app/server/shared/dto"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager = sqldb.NewDatabase("integrations", sqldb.DatabaseConfig{Migrations: "./migrations"})
)

//encore:api auth method=GET path=/integrations
func GetIntegrations(ctx context.Context, req *dto.GetIntegrationsRequest) (*dto.GetIntegrationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// TODO: Implement full CRUD with database
	return &dto.GetIntegrationsResponse{
		Code:         200,
		Message:      "integrations retrieved successfully",
		Integrations: nil,
	}, nil
}

//encore:api auth method=GET path=/integrations/:id
func GetIntegration(ctx context.Context, id string, req *dto.GetIntegrationRequest) (*dto.GetIntegrationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetIntegrationResponse{
		Code:        200,
		Message:     "integration retrieved successfully",
		Integration: nil,
	}, nil
}

//encore:api auth method=POST path=/integrations
func CreateIntegration(ctx context.Context, req *dto.CreateIntegrationRequest) (*dto.CreateIntegrationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// TODO: Get actual organization ID from user's session
	// For now, use a placeholder - in production, fetch from auth service
	orgID := "org-placeholder"

	integrationID := uuid.NewString()

	// TODO: Insert into database

	// Publish integration.created event using Encore best practices
	// Use IntegrationEventTopic for integration-specific events
	event := events.NewIntegrationCreatedEvent(orgID, integrationID, "provider", "name", true)
	if _, err := topics.IntegrationEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish integration.created event", "error", err, "integration_id", integrationID)
		// Don't fail the request - event publishing is best effort
	}

	return &dto.CreateIntegrationResponse{
		Code:    201,
		Message: "integration created successfully",
	}, nil
}

//encore:api auth method=PUT path=/integrations/:id
func UpdateIntegration(ctx context.Context, id string, req *dto.UpdateIntegrationRequest) (*dto.UpdateIntegrationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// TODO: Get actual organization ID from database
	orgID := "org-placeholder"

	// Publish integration.updated event
	event := events.NewIntegrationUpdatedEvent(orgID, id, []string{"updated"}, nil)
	if _, err := topics.IntegrationEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish integration.updated event", "error", err, "integration_id", id)
	}

	return &dto.UpdateIntegrationResponse{
		Code:    200,
		Message: "integration updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/integrations/:id
func DeleteIntegration(ctx context.Context, id string, req *dto.DeleteIntegrationRequest) (*dto.DeleteIntegrationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// TODO: Get actual organization ID and provider from database
	orgID := "org-placeholder"
	provider := "provider-placeholder"

	// Publish integration.deleted event
	event := events.NewIntegrationDeletedEvent(orgID, id, provider)
	if _, err := topics.IntegrationEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish integration.deleted event", "error", err, "integration_id", id)
	}

	return &dto.DeleteIntegrationResponse{
		Code:    200,
		Message: "integration deleted successfully",
	}, nil
}

// ============================================================================
// PUB/SUB: Organization Event Handler (Cascade Cleanup)
// ============================================================================

var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "integrations-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ============================================================================
// PUB/SUB: Scheduling & Usage Event Handlers (Integration Sync)
// ============================================================================

var _ = pubsub.NewSubscription(topics.SchedulingEventTopic, "integrations-scheduling-events", pubsub.SubscriptionConfig[*events.SchedulingEvent]{
	Handler: ProcessSchedulingEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

var _ = pubsub.NewSubscription(topics.UsageEventTopic, "integrations-usage-events", pubsub.SubscriptionConfig[*events.UsageEvent]{
	Handler: ProcessUsageEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ProcessSchedulingEvent triggers integration sync when appointments change.
func ProcessSchedulingEvent(ctx context.Context, event *events.SchedulingEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventAppointmentBooked:
		if event.AppointmentBooked != nil {
			rlog.Info("Appointment booked — syncing to integrations", "org_id", orgID)
			return handleAppointmentBooked(ctx, orgID, event.AppointmentBooked)
		}
	case events.EventAppointmentCompleted:
		if event.AppointmentCompleted != nil {
			rlog.Info("Appointment completed — syncing to integrations", "org_id", orgID)
			return handleAppointmentCompleted(ctx, orgID, event.AppointmentCompleted)
		}
	}
	return nil
}

func handleAppointmentBooked(ctx context.Context, orgID string, payload *events.AppointmentBookedPayload) error {
	rlog.Debug("Syncing appointment booking to integrations", "org_id", orgID, "appointment_id", payload.AppointmentID)
	return nil
}

func handleAppointmentCompleted(ctx context.Context, orgID string, payload *events.AppointmentCompletedPayload) error {
	rlog.Debug("Syncing appointment completion to integrations", "org_id", orgID, "appointment_id", payload.AppointmentID)
	return nil
}

// ProcessUsageEvent triggers integration sync when usage limits change.
func ProcessUsageEvent(ctx context.Context, event *events.UsageEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventPlanLimitExceeded:
		if event.PlanLimitExceeded != nil {
			rlog.Warn("Usage limit exceeded — pausing integration sync", "org_id", orgID)
			return handleUsageExceeded(ctx, orgID, event.PlanLimitExceeded)
		}
	}
	return nil
}

func handleUsageExceeded(ctx context.Context, orgID string, payload *events.PlanLimitExceededPayload) error {
	rlog.Info("Integration sync paused due to usage limit", "org_id", orgID, "metric_key", payload.MetricKey)
	return nil
}

// ProcessOrganizationEvent handles organization lifecycle events from organizations service.
// When an organization is deleted, all integration data for that org is soft-deleted.
func ProcessOrganizationEvent(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgDeleted:
		rlog.Info("Organization deleted — cascading integrations cleanup", "org_id", orgID, "event_id", event.EventID)
		return handleOrgDeleted(ctx, orgID)
	}
	return nil
}

// handleOrgDeleted soft-deletes all integration data for the deleted organization.
func handleOrgDeleted(ctx context.Context, orgID string) error {
	now := time.Now()

	// Soft-delete integrations
	_, err := databaseManager.Exec(ctx, `
		UPDATE integrations SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete integrations for org %s: %w", orgID, err)
	}

	// Soft-delete integration sync logs
	_, err = databaseManager.Exec(ctx, `
		UPDATE integration_sync_logs SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete sync logs for org %s: %w", orgID, err)
	}

	// Soft-delete calendar connections
	_, err = databaseManager.Exec(ctx, `
		UPDATE calendar_connections SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete calendar connections for org %s: %w", orgID, err)
	}

	// Soft-delete calendar events
	_, err = databaseManager.Exec(ctx, `
		UPDATE calendar_events SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete calendar events for org %s: %w", orgID, err)
	}

	// Soft-delete social channel configs
	_, err = databaseManager.Exec(ctx, `
		UPDATE social_channel_configs SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete social channel configs for org %s: %w", orgID, err)
	}

	// Soft-delete WhatsApp templates
	_, err = databaseManager.Exec(ctx, `
		UPDATE whatsapp_templates SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete WhatsApp templates for org %s: %w", orgID, err)
	}

	// Soft-delete video meeting configs
	_, err = databaseManager.Exec(ctx, `
		UPDATE video_meeting_configs SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete video meeting configs for org %s: %w", orgID, err)
	}

	rlog.Info("Integrations cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}
