package dto

type DeleteTemplateRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type DeleteTemplateResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
