package dto

import (
	"encoding/json"
	"time"
)

type GetNotificationResponse struct {
	Code         int                 `json:"code"`
	Message      string              `json:"message"`
	Notification *NotificationDetail `json:"notification"`
}

type NotificationDetail struct {
	Id             string          `json:"id"`
	UserId         string          `json:"user_id"`
	OrganizationId *string         `json:"organization_id,omitempty"`
	Type           string          `json:"type"`
	Category       string          `json:"category"`
	Title          string          `json:"title"`
	Message        string          `json:"message"`
	Data           json.RawMessage `json:"data,omitempty"`
	Priority       int             `json:"priority"`
	ReadAt         *time.Time      `json:"read_at,omitempty"`
	SentAt         *time.Time      `json:"sent_at,omitempty"`
	CreatedAt      time.Time       `json:"created_at"`
	UpdatedAt      time.Time       `json:"updated_at"`
}
