package dto

type MagicLinkVerifyRequest struct {
	Token string `json:"token" validate:"required"`
}

type MagicLinkVerifyResponse struct {
	Code         int    `json:"code"`
	Message      string `json:"message"`
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresAt    int64  `json:"expires_at"`
}
