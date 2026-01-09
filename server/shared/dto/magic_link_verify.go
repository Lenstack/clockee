package dto

type MagicLinkVerifyRequest struct {
	Token string `json:"token" validate:"required"`
}

type MagicLinkVerifyResponse struct {
	Code    int      `json:"code"`
	Message string   `json:"message"`
	Session []string `header:"set-cookie"`
}
