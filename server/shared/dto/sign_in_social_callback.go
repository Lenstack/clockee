package dto

type SignInSocialCallbackRequest struct {
	Code string `json:"code"`
}

type SignInSocialCallbackResponse struct {
	RedirectURL string `json:"redirect_url"`
}
