package dto

type PauseSubscriptionRequest struct {
	OrganizationId string  `json:"organization_id" validate:"required,uuid"`
	PauseReason    *string `json:"pause_reason,omitempty"`
}

type PauseSubscriptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
