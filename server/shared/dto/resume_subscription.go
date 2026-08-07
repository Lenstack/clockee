package dto

type ResumeSubscriptionRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type ResumeSubscriptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
