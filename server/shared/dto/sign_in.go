package dto

type SignInRequest struct {
	Email         string `json:"email" validate:"required,email"`
	Password      string `json:"password" validate:"required,min=8"`
	TwoFactorCode string `json:"two_factor_code,omitempty"`
}

type SignInResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `header:"set-cookie"`
	ExpiresAt    int64  `json:"expires_at"`
}
