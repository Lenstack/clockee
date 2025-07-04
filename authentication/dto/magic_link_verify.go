package dto

type MagicLinkVerifyRequest struct {
	Token       string `query:"token" validate:"required"`
	RedirectURL string `query:"redirect_url" validate:"required,url"`
}

type MagicLinkVerifyResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresAt    int64  `json:"expires_at"`
}
