package entities

import (
	"encoding/json"
	"time"
)

type Notification struct {
	Id             string          `json:"id"`
	UserId         string          `json:"user_id"`
	OrganizationId string          `json:"organization_id,omitempty"`
	Type           string          `json:"type"`
	Category       string          `json:"category"`
	Title          string          `json:"title"`
	Message        string          `json:"message"`
	Data           json.RawMessage `json:"data,omitempty"`
	Priority       int             `json:"priority"`
	ReadAt         time.Time       `json:"read_at,omitzero"`
	SentAt         time.Time       `json:"sent_at,omitzero"`
	CreatedAt      time.Time       `json:"created_at"`
	UpdatedAt      time.Time       `json:"updated_at"`
	DeletedAt      time.Time       `json:"deleted_at,omitzero"`
}

type IncomingNotificationEvent struct {
	Id             string          `json:"id"`
	UserId         string          `json:"user_id"`
	OrganizationId string          `json:"organization_id,omitempty"`
	Type           string          `json:"type"`
	Category       string          `json:"category"`
	Title          string          `json:"title"`
	Message        string          `json:"message"`
	Data           json.RawMessage `json:"data,omitempty"`
	Priority       int             `json:"priority"`
	CreatedAt      time.Time       `json:"created_at"`
}
