package entities

import (
	"time"
)

type StaffPool struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	Name           string     `json:"name"`
	Description    *string    `json:"description"`
	Algorithm      *string    `json:"algorithm"` // round_robin | least_busy | random
	IsActive       bool       `json:"is_active"`
	DeletedAt      *time.Time `json:"deleted_at,omitempty"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}
