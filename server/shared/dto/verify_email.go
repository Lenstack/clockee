package dto

// SendEmailVerificationRequest - Request to send email verification link
type SendEmailVerificationRequest struct {
	Email string `json:"email" validate:"required,email"`
}

// SendEmailVerificationResponse - Response after sending verification email
type SendEmailVerificationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// VerifyEmailRequest - Request to verify email with token
type VerifyEmailRequest struct {
	Token string `json:"token" validate:"required"`
}

// VerifyEmailResponse - Response after email verification
type VerifyEmailResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Email   string `json:"email,omitempty"`
}
