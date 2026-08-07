package dto

import "net/http"

type SignOutRequest struct {
	AccessToken  *http.Cookie `cookie:"access_token"`
	RefreshToken *http.Cookie `cookie:"refresh_token"`
}

type SignOutResponse struct {
	Code    int      `json:"code"`
	Message string   `json:"message"`
	Session []string `header:"Set-Cookie"`
}
