package dto

import "net/http"

type RefreshTokenRequest struct {
	RefreshToken *http.Cookie `cookie:"refresh_token"`
}

type RefreshTokenResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `header:"set-cookie"`
	ExpiresAt    int64  `json:"expires_at"`
}
