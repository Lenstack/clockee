package dto

type SignInSocialCallbackRequest struct {
	Code  string `query:"code" json:"code"`
	State string `query:"state" json:"state"`
	Error string `query:"error" json:"error,omitempty"`
}

type SignInSocialCallbackResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresAt    int64  `json:"expires_at"`
}
