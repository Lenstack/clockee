package dto

import "net/http"

type RefreshTokenRequest struct {
	RefreshToken *http.Cookie `cookie:"rt"`
}

type RefreshTokenResponse struct {
	Code    int      `json:"code"`
	Message string   `json:"message"`
	Session []string `header:"Set-Cookie"`
}
