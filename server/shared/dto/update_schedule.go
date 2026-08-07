package dto

import (
	"encoding/json"
	"time"
)

type UpdateScheduleRequest struct {
	OrganizationId   string           `json:"organization_id" validate:"required,uuid"`
	RecipientContact *string          `json:"recipient_contact,omitempty"`
	Subject          *string          `json:"subject,omitempty"`
	Body             *string          `json:"body,omitempty"`
	TemplateVars     *json.RawMessage `json:"template_vars,omitempty"`
	ScheduledFor     *time.Time       `json:"scheduled_for,omitempty"`
	MaxAttempts      *int             `json:"max_attempts,omitempty"`
}

type UpdateScheduleResponse struct {
	Code     int               `json:"code"`
	Message  string            `json:"message"`
	Schedule *ScheduleResponse `json:"schedule"`
}
