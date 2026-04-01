package integrations

import (
	"context"
	"errors"

	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/storage/sqldb"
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
	return &dto.GetIntegrationsResponse{
		Code:         200,
		Message:      "integrations retrieved successfully",
		Integrations: []*entities.Integration{},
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
		Integration: &entities.Integration{},
	}, nil
}

//encore:api auth method=POST path=/integrations
func CreateIntegration(ctx context.Context, req *dto.CreateIntegrationRequest) (*dto.CreateIntegrationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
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
	return &dto.DeleteIntegrationResponse{
		Code:    200,
		Message: "integration deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/integrations/:id/sync
func SyncIntegration(ctx context.Context, id string, req *dto.SyncIntegrationRequest) (*dto.SyncIntegrationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.SyncIntegrationResponse{
		Code:    200,
		Message: "integration synced successfully",
	}, nil
}

//encore:api auth method=GET path=/integrations/:id/logs
func GetIntegrationLogs(ctx context.Context, id string, req *dto.GetIntegrationLogsRequest) (*dto.GetIntegrationLogsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetIntegrationLogsResponse{
		Code:            200,
		Message:         "integration logs retrieved successfully",
		IntegrationLogs: []*entities.IntegrationLog{},
	}, nil
}
