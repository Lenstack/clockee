package dto

type VerifyEmailRequest struct {
	Email string `json:"email" validate:"required,email"`
}

type VerifyEmailResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
