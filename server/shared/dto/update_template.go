package dto

import (
	"encoding/json"
)

type UpdateTemplateRequest struct {
	OrganizationId string           `json:"organization_id" validate:"required,uuid"`
	Name           *string          `json:"name,omitempty" validate:"omitempty,max=100"`
	TemplateType   *string          `json:"template_type,omitempty"`
	Channel        *string          `json:"channel,omitempty"`
	Subject        *string          `json:"subject,omitempty"`
	BodyHTML       *string          `json:"body_html,omitempty"`
	BodyText       *string          `json:"body_text,omitempty"`
	Variables      *json.RawMessage `json:"variables,omitempty"`
	Locale         *string          `json:"locale,omitempty"`
	IsActive       *bool            `json:"is_active,omitempty"`
	IsDefault      *bool            `json:"is_default,omitempty"`
	Metadata       *json.RawMessage `json:"metadata,omitempty"`
}

type UpdateTemplateResponse struct {
	Code     int               `json:"code"`
	Message  string            `json:"message"`
	Template *TemplateResponse `json:"template"`
}
