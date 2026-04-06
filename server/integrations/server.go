package integrations

import (
	"context"
	"errors"

	"encore.app/server/shared/dto"
	"encore.app/server/shared/events"
	"encore.dev/beta/auth"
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

	integrationID := uuid.NewString()

	// TODO: Insert into database

	// Publish integration.created event (non-blocking)
	_ = events.PublishIntegrationCreated(ctx, "org-id-placeholder", integrationID, "provider", "name", true)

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

	// Publish integration.updated event
	_ = events.PublishIntegrationUpdated(ctx, "org-id-placeholder", id, nil, nil)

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

	// Publish integration.deleted event
	_ = events.PublishIntegrationDeleted(ctx, "org-id-placeholder", id, "provider")

	return &dto.DeleteIntegrationResponse{
		Code:    200,
		Message: "integration deleted successfully",
	}, nil
}
