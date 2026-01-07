package dto

type MagicLinkVerifyRequest struct {
	Token string `json:"token" validate:"required"`
}

type MagicLinkVerifyResponse struct {
	Session []string `header:"set-cookie"`
}
