package dto

import (
	"encoding/json"
	"time"
)

type CreateScheduleRequest struct {
	OrganizationId   string          `json:"organization_id" validate:"required,uuid"`
	EntityType       string          `json:"entity_type" validate:"required,max=50"`
	EntityId         string          `json:"entity_id" validate:"required,uuid"`
	RecipientType    string          `json:"recipient_type" validate:"required,oneof=customer staff member"`
	RecipientId      string          `json:"recipient_id" validate:"required,uuid"`
	RecipientContact string          `json:"recipient_contact" validate:"required"`
	Channel          string          `json:"channel" validate:"required,oneof=email sms whatsapp push in_app webhook"`
	TemplateId       *string         `json:"template_id,omitempty" validate:"omitempty,uuid"`
	TimingMinutes    int             `json:"timing_minutes" validate:"gte=0"`
	Subject          *string         `json:"subject,omitempty"`
	Body             string          `json:"body" validate:"required"`
	TemplateVars     json.RawMessage `json:"template_vars"`
	ScheduledFor     time.Time       `json:"scheduled_for" validate:"required"`
	MaxAttempts      int             `json:"max_attempts" validate:"omitempty,min=1,max=10"`
}

type CreateScheduleResponse struct {
	Code     int               `json:"code"`
	Message  string            `json:"message"`
	Schedule *ScheduleResponse `json:"schedule"`
}

type ScheduleResponse struct {
	Id               string          `json:"id"`
	OrganizationId   string          `json:"organization_id"`
	EntityType       string          `json:"entity_type"`
	EntityId         string          `json:"entity_id"`
	RecipientType    string          `json:"recipient_type"`
	RecipientId      string          `json:"recipient_id"`
	RecipientContact string          `json:"recipient_contact"`
	Channel          string          `json:"channel"`
	TemplateId       *string         `json:"template_id,omitempty"`
	TimingMinutes    int             `json:"timing_minutes"`
	Subject          *string         `json:"subject,omitempty"`
	Body             string          `json:"body"`
	TemplateVars     json.RawMessage `json:"template_vars"`
	ScheduledFor     time.Time       `json:"scheduled_for"`
	Status           string          `json:"status"`
	SentAt           *time.Time      `json:"sent_at,omitempty"`
	ErrorMessage     *string         `json:"error_message,omitempty"`
	Attempts         int             `json:"attempts"`
	MaxAttempts      int             `json:"max_attempts"`
	CreatedAt        time.Time       `json:"created_at"`
	UpdatedAt        time.Time       `json:"updated_at"`
}
