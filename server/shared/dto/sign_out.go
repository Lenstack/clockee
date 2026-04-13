package dto

import "net/http"

type SignOutRequest struct {
	AccessToken  *http.Cookie `cookie:"at"`
	RefreshToken *http.Cookie `cookie:"rt"`
}

type SignOutResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
