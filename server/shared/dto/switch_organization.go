package dto

type SwitchOrganizationRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type SwitchOrganizationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
