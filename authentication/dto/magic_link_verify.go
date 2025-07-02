package dto

type MagicLinkVerifyRequest struct {
	Token       string `query:"token"`
	RedirectURL string `query:"redirect_url"`
}

type MagicLinkVerifyResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresAt    int64  `json:"expires_at"`
}
