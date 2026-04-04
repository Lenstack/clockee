package dto

import (
	"encoding/json"
	"time"
)

type CreateTemplateRequest struct {
	OrganizationId string          `json:"organization_id" validate:"required,uuid"`
	Name           string          `json:"name" validate:"required,max=100"`
	TemplateType   string          `json:"template_type" validate:"required,oneof=confirmation reminder cancellation reschedule follow_up review_request no_show waitlist_available payment_receipt payment_failed payment_confirmation intake_form welcome custom"`
	Channel        string          `json:"channel" validate:"required,oneof=email sms whatsapp push in_app webhook"`
	Subject        *string         `json:"subject,omitempty"`
	BodyHTML       *string         `json:"body_html,omitempty"`
	BodyText       string          `json:"body_text" validate:"required"`
	Variables      json.RawMessage `json:"variables"`
	Locale         string          `json:"locale" validate:"omitempty,iso639_1"`
	IsActive       *bool           `json:"is_active"`
	IsDefault      *bool           `json:"is_default"`
	Metadata       json.RawMessage `json:"metadata"`
}

type CreateTemplateResponse struct {
	Code     int               `json:"code"`
	Message  string            `json:"message"`
	Template *TemplateResponse `json:"template"`
}

type TemplateResponse struct {
	Id             string          `json:"id"`
	OrganizationId string          `json:"organization_id"`
	Name           string          `json:"name"`
	TemplateType   string          `json:"template_type"`
	Channel        string          `json:"channel"`
	Subject        *string         `json:"subject,omitempty"`
	BodyHTML       *string         `json:"body_html,omitempty"`
	BodyText       string          `json:"body_text"`
	Variables      json.RawMessage `json:"variables"`
	Locale         string          `json:"locale"`
	IsActive       bool            `json:"is_active"`
	IsDefault      bool            `json:"is_default"`
	Metadata       json.RawMessage `json:"metadata"`
	CreatedAt      time.Time       `json:"created_at"`
	UpdatedAt      time.Time       `json:"updated_at"`
}
