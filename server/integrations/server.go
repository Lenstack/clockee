package integrations

import (
	"context"
	"errors"

	"encore.app/server/shared/dto"
	"encore.dev/beta/auth"
)

//encore:api auth method=GET path=/integrations
func GetIntegrations(ctx context.Context, req *dto.GetIntegrationsRequest) (*dto.GetIntegrationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetIntegrationsResponse{
		Code:    200,
		Message: "integrations retrieved successfully",
	}, nil
}
