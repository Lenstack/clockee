package dto

import (
	"encoding/json"

	"encore.app/server/shared/entities"
)

type CreateNotificationRequest struct {
	UserId         string          `json:"user_id" validate:"required,uuid"`
	OrganizationId string          `json:"organization_id" validate:"omitempty,uuid"`
	Title          string          `json:"title" validate:"required,max=100"`
	Message        string          `json:"message" validate:"required,max=500"`
	Type           string          `json:"type" validate:"required,oneof=email sms whatsapp push in_app"`
	Category       string          `json:"category" validate:"required,oneof=booking cancellation reminder payment payout system ai"`
	Priority       int             `json:"priority" validate:"omitempty,min=1,max=5"`
	Data           json.RawMessage `json:"data,omitempty"`
}

type CreateNotificationResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Notification *entities.Notification `json:"notification"`
}
