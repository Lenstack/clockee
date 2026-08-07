package dto

// ChangeEmailRequest - Request to change email address
type ChangeEmailRequest struct {
	NewEmail string `json:"new_email" validate:"required,email"`
	Password string `json:"password" validate:"required"`
}

// ChangeEmailResponse - Response after email change request
type ChangeEmailResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// VerifyEmailChangeRequest - Request to verify email change with token
type VerifyEmailChangeRequest struct {
	Token string `json:"token" validate:"required"`
}

// VerifyEmailChangeResponse - Response after email change verification
type VerifyEmailChangeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
