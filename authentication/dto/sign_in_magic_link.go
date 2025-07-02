package dto

type SignInMagicLinkRequest struct {
	Email       string `json:"email"`
	RedirectURL string `json:"redirect_url"`
}

type SignInMagicLinkResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
