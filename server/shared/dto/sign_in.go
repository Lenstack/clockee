package dto

type SignInRequest struct {
	Email         string `json:"email" validate:"required,email"`
	Password      string `json:"password" validate:"required,min=8"`
	TwoFactorCode string `json:"two_factor_code,omitempty"`
}

type SignInResponse struct {
	Code         int      `json:"code"`
	Message      string   `json:"message"`
	Session      []string `header:"Set-Cookie"`
	AccessToken  string   `json:"access_token"`
	RefreshToken string   `json:"refresh_token"`
	ExpiresAt    int64    `json:"expires_at"`
}
