package payments

import (
	"context"
	"errors"

	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
)

var (
	PaymentEventManager = pubsub.NewTopic[*entities.PaymentEvent]("payment-events", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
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

//encore:api auth method=POST path=/payments
func CreatePayment(ctx context.Context, req *dto.CreatePaymentRequest) (*dto.CreatePaymentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Here you would typically create the payment and possibly publish an event
	return &dto.CreatePaymentResponse{
		Code:    200,
		Message: "payment created successfully",
	}, nil
}
