package dto

type SignOutRequest struct {
	RefreshToken string `json:"refresh_token" validate:"required"`
}

type SignOutResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
