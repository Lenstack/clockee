package dto

type SignInSocialCallbackParams struct {
}

type SignInSocialCallbackResponse struct {
	Code        int    `json:"code"`
	Message     string `json:"message"`
	RedirectURL string `json:"redirect_url"`
}
