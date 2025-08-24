package invoicing

import (
	"context"
	"errors"

	"encore.app/server/shared/dto"
	"encore.dev/beta/auth"
)

//encore:api auth method=GET path=/invoices
func GetInvoices(ctx context.Context) (*dto.GetInvoicesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetInvoicesResponse{
		Code:    200,
		Message: "invoices retrieved successfully",
	}, nil
}
