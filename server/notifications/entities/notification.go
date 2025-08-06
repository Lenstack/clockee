package entities

import (
	"encoding/json"
	"time"
)

type NotificationEvent struct {
	Id             string          `json:"id"`
	UserId         string          `json:"user_id"`
	OrganizationId string          `json:"organization_id"`
	Title          string          `json:"title"`
	Message        string          `json:"message"`
	Type           string          `json:"type"`
	Priority       int             `json:"priority"`
	Metadata       json.RawMessage `json:"metadata,omitempty"`
	CreatedAt      time.Time       `json:"created_at"`
}

type NotificationRequest struct {
	UserId         string          `json:"user_id" validate:"required,uuid"`
	OrganizationId string          `json:"organization_id" validate:"required,uuid"`
	Title          string          `json:"title" validate:"required,max=100"`
	Message        string          `json:"message" validate:"required,max=500"`
	Type           string          `json:"type" validate:"required,oneof=email sms push system whatsapp"`
	Priority       int             `json:"priority" validate:"min=1,max=5"`
	Metadata       json.RawMessage `json:"metadata,omitempty"`
}
