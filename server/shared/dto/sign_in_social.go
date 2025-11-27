package dto

type SignInSocialRequest struct {
	Provider string `json:"provider" validate:"required"`
}

type SignInSocialResponse struct {
	Code        int    `json:"code"`
	Message     string `json:"message"`
	RedirectURL string `json:"redirect_url"`
}
