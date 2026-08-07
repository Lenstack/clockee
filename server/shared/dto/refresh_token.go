package dto

import "net/http"

type RefreshTokenRequest struct {
	RefreshToken *http.Cookie `cookie:"refresh_token"`
}

type RefreshTokenResponse struct {
	Code    int      `json:"code"`
	Message string   `json:"message"`
	Session []string `header:"Set-Cookie"`
}
