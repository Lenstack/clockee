package dto

type CreateCustomerPortalSessionRequest struct {
	ReturnURL string `json:"return_url" validate:"omitempty,url"`
}

type CreateCustomerPortalSessionResponse struct {
	Code        int    `json:"code"`
	Message     string `json:"message"`
	RedirectURL string `json:"redirect_url"`
}
