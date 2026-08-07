package dto

type GetTemplateRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type GetTemplateResponse struct {
	Code     int               `json:"code"`
	Message  string            `json:"message"`
	Template *TemplateResponse `json:"template"`
}
