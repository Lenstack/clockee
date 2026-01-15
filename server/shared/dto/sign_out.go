package dto

type SignOutRequest struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
}

type SignOutResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
