package dto

type SignInSocialRequest struct {
	Provider    string   `json:"provider" validate:"required,oneof=google facebook discord"`
	CallBackURL string   `json:"callback_url" validate:"required,url"`
	Scopes      []string `json:"scopes" validate:"omitempty,unique"`
}

type SignInSocialResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresAt    int64  `json:"expires_at"`
}
