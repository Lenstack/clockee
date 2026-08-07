package dto

import "encore.app/server/shared"

type GetTemplatesRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
	TemplateType   string `json:"template_type" query:"template_type"`
	Channel        string `json:"channel" query:"channel"`
	Locale         string `json:"locale" query:"locale"`
	Page           int    `json:"page" query:"page" validate:"min=1"`
	Limit          int    `json:"limit" query:"limit" validate:"min=1,max=100"`
}

type GetTemplatesResponse struct {
	Code       int               `json:"code"`
	Message    string            `json:"message"`
	Templates  []*TemplateResponse `json:"templates"`
	Pagination shared.PageResponse `json:"pagination"`
}
