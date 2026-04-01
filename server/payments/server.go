package payments

import (
	"context"
	"errors"

	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/storage/sqldb"
)

var (
	databaseManager = sqldb.NewDatabase("payments", sqldb.DatabaseConfig{Migrations: "./migrations"})
)

//encore:api auth method=GET path=/payments
func GetPayments(ctx context.Context, req *dto.GetPaymentsRequest) (*dto.GetPaymentsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()

	return &dto.GetPaymentsResponse{
		Code:         200,
		Message:      "payments retrieved successfully",
		Payments:     []*entities.Payment{},
		PageResponse: req.BuildResponse(100),
	}, nil
}

//encore:api auth method=POST path=/payments
func CreatePayment(ctx context.Context, req *dto.CreatePaymentRequest) (*dto.CreatePaymentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreatePaymentResponse{
		Code:    200,
		Message: "payment created successfully",
	}, nil
}

//encore:api auth method=POST path=/payments/{paymentId}/refund
func RefundPayment(ctx context.Context, req *dto.RefundPaymentRequest) (*dto.RefundPaymentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.RefundPaymentResponse{
		Code:    200,
		Message: "payment refunded successfully",
	}, nil
}
