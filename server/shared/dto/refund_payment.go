package dto

type RefundPaymentRequest struct {
	PaymentID string `json:"payment_id"`
}

type RefundPaymentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
