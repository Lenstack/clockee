package entities

import (
	"encoding/json"
	"time"
)

type Notification struct {
	Id             string          `json:"id"`
	UserId         string          `json:"user_id"`
	OrganizationId string          `json:"organization_id"`
	Title          string          `json:"title"`
	Message        string          `json:"message"`
	Type           string          `json:"type"`
	Priority       int             `json:"priority"`
	Metadata       json.RawMessage `json:"metadata,omitempty"`
	Status         string          `json:"status"`
	ReadAt         time.Time       `json:"read_at"`
	CreatedAt      time.Time       `json:"created_at"`
	UpdatedAt      time.Time       `json:"updated_at"`
}

type NotificationEvent struct {
	Id             string          `json:"id"`
	UserId         string          `json:"user_id"`
	OrganizationId string          `json:"organization_id"`
	Title          string          `json:"title"`
	Message        string          `json:"message"`
	Type           string          `json:"type"`
	Priority       int             `json:"priority"`
	Metadata       json.RawMessage `json:"metadata,omitempty"`
}
