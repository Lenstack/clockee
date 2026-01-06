package dto

import "net/http"

type SignOutRequest struct {
	AccessToken  string       `json:"access_token" validate:"required"`
	RefreshToken *http.Cookie `cookie:"refresh_token"`
}

type SignOutResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
