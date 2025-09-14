package dto

import (
	"encoding/json"

	"encore.app/server/shared/entities"
)

type CreateNotificationRequest struct {
	UserId         string          `json:"user_id" validate:"required,uuid"`
	OrganizationId string          `json:"organization_id" validate:"required,uuid"`
	Title          string          `json:"title" validate:"required,max=100"`
	Message        string          `json:"message" validate:"required,max=500"`
	Type           string          `json:"type" validate:"required,oneof=email sms push system whatsapp"`
	Priority       int             `json:"priority" validate:"min=1,max=5"`
	Metadata       json.RawMessage `json:"metadata,omitempty"`
}

type CreateNotificationResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Notification *entities.Notification `json:"notification"`
}
