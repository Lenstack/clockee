package dto

type SignInMagicLinkRequest struct {
	Email       string `json:"email" validate:"required,email"`
	RedirectURL string `json:"redirect_url" validate:"required,url"`
}

type SignInMagicLinkResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
