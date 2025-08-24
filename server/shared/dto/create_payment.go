package dto

type CreatePaymentRequest struct{}

type CreatePaymentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
