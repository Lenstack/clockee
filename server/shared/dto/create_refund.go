package dto

type RefundRequest struct {
	PaymentIntentId string `json:"payment_intent_id" validate:"required"`
	Amount          int64  `json:"amount" validate:"required,gt=0"`
	Reason          string `json:"reason" validate:"oneof=duplicate fraudulent requested_by_customer other"`
	Description     string `json:"description"`
}

type RefundResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
