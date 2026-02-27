package entities

import "time"

type Webhook struct {
	Id              string     `json:"id"`
	OrganizationId  string     `json:"organization_id"`
	Url             string     `json:"url"`
	Events          *string    `json:"events"` // JSON array of event names
	Secret          *string    `json:"secret,omitempty"`
	IsActive        bool       `json:"is_active"`
	LastTriggeredAt *time.Time `json:"last_triggered_at"`
	FailureCount    int        `json:"failure_count"`
	DeletedAt       *time.Time `json:"deleted_at,omitempty"`
	CreatedAt       *time.Time `json:"created_at"`
	UpdatedAt       *time.Time `json:"updated_at"`
}
