package integrations

import (
	"context"
	"errors"

	"encore.app/server/shared/dto"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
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
