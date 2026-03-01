package entities

import (
	"time"
)

type Waitlist struct {
	Id                   string     `json:"id"`
	OrganizationId       string     `json:"organization_id"`
	ServiceId            *string    `json:"service_id"`
	Name                 string     `json:"name"`
	Description          *string    `json:"description"`
	MaxSize              *int       `json:"max_size"`
	IsActive             bool       `json:"is_active"`
	AutoPromote          bool       `json:"auto_promote"`
	NotifyOnAvailability bool       `json:"notify_on_availability"`
	DeletedAt            *time.Time `json:"deleted_at,omitempty"`
	CreatedAt            *time.Time `json:"created_at"`
	UpdatedAt            *time.Time `json:"updated_at"`
}
