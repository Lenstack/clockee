package dto

type CreateCustomerPortalSessionRequest struct {
	ReturnURL string `json:"return_url" validate:"required,url"`
	ExpiresIn int    `json:"expires_in,omitempty"` // hours, default 24
}

type CreateCustomerPortalSessionResponse struct {
	Code      int    `json:"code"`
	Message   string `json:"message"`
	RawToken  string `json:"raw_token"`
	PortalURL string `json:"portal_url"`
	ExpiresAt string `json:"expires_at"`
}
