package entities

import "time"

type BusinessRule struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	Name           string     `json:"name"`
	Type           string     `json:"type"`
	Conditions     *string    `json:"conditions"` // JSON rule conditions
	Actions        *string    `json:"actions"`    // JSON rule actions
	IsActive       bool       `json:"is_active"`
	Priority       int        `json:"priority"`
	DeletedAt      *time.Time `json:"deleted_at,omitempty"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}
