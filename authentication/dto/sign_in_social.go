package dto

type SignInSocialRequest struct {
	Provider    string   `json:"provider"`
	CallBackURL string   `json:"callback_url"`
	Scopes      []string `json:"scopes"`
}

type SignInSocialResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresAt    int64  `json:"expires_at"`
}
