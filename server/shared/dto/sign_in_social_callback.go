package dto

type SignInSocialCallbackRequest struct {
}

type SignInSocialCallbackResponse struct {
	RedirectURL string `json:"redirect_url"`
}
