package dto

type SignOutRequest struct {
	AccessToken  string `json:"access_token" validate:"required"`
	RefreshToken string `json:"refresh_token" validate:"required"`
}

type SignOutResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
