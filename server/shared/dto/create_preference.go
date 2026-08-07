package dto

import "time"

type CreatePreferenceRequest struct {
	OrganizationId string  `json:"organization_id" validate:"required,uuid"`
	EntityType     string  `json:"entity_type" validate:"required,oneof=organization service staff customer"`
	EntityId       string  `json:"entity_id" validate:"required,uuid"`
	EventType      string  `json:"event_type" validate:"required,max=100"`
	Channel        string  `json:"channel" validate:"required,oneof=email sms whatsapp push in_app webhook"`
	TimingType     string  `json:"timing_type" validate:"required,oneof=before after on_event recurring"`
	TimingMinutes  int     `json:"timing_minutes" validate:"gte=0"`
	TemplateId     *string `json:"template_id,omitempty" validate:"omitempty,uuid"`
	IsActive       *bool   `json:"is_active"`
}

type CreatePreferenceResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Preference *PreferenceResponse `json:"preference"`
}

type PreferenceResponse struct {
	Id             string    `json:"id"`
	OrganizationId string    `json:"organization_id"`
	EntityType     string    `json:"entity_type"`
	EntityId       string    `json:"entity_id"`
	EventType      string    `json:"event_type"`
	Channel        string    `json:"channel"`
	TimingType     string    `json:"timing_type"`
	TimingMinutes  int       `json:"timing_minutes"`
	TemplateId     *string   `json:"template_id,omitempty"`
	IsActive       bool      `json:"is_active"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}
