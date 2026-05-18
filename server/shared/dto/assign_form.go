package dto

type AssignFormRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
	ServiceId      string `json:"service_id"`
}

type AssignFormResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
