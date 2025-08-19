package payments

import (
	"context"
	"errors"

	"encore.app/server/shared/dto"
	"encore.dev/beta/auth"
)

//encore:api auth method=GET path=/payments
func GetPayments(ctx context.Context) (*dto.GetPaymentsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetPaymentsResponse{
		Code:    200,
		Message: "payments retrieved successfully",
	}, nil
}
