package dto

type SendEmailVerificationRequest struct {
	Email string `json:"email" validate:"required,email"`
}

type SendEmailVerificationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
