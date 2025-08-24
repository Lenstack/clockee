package dto

type VerifyEmailRequest struct {
	Token string `json:"token" validate:"required"`
}

type VerifyEmailResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
