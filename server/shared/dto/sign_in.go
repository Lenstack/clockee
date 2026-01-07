package dto

type SignInRequest struct {
	Email         string `json:"email" validate:"required,email"`
	Password      string `json:"password" validate:"required,min=8"`
	TwoFactorCode string `json:"two_factor_code,omitempty"`
}

type SignInResponse struct {
	Session []string `header:"set-cookie"`
}
