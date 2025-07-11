package dto

import "encore.app/server/authentication/entities"

type RefundRequest struct {
	PaymentIntentId string  `json:"payment_intent_id" validate:"required"`
	Amount          int     `json:"amount" validate:"required,gt=0"`
	Reason          *string `json:"reason"`
}

// RefundResponse represents the response for processing a refund
type RefundResponse struct {
	Code    int              `json:"code"`
	Message string           `json:"message"`
	Refund  *entities.Refund `json:"refund"`
}
