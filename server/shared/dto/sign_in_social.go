package dto

type SignInSocialRequest struct {
	Provider string `json:"provider" validate:"required"`
}

type SignInSocialResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	AuthURL string `json:"auth_url"`
}
