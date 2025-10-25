package dto

type SignInMagicLinkRequest struct {
	Email string `json:"email" validate:"required,email"`
}

type SignInMagicLinkResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
