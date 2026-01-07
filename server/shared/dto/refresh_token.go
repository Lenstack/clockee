package dto

import "net/http"

type RefreshTokenRequest struct {
	RefreshToken *http.Cookie `cookie:"refresh_token"`
}

type RefreshTokenResponse struct {
	Session []string `header:"set-cookie"`
}
