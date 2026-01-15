package entities

import (
	"encoding/json"
	"time"
)

type Resource struct {
	Id             string          `json:"id"`
	OrganizationId string          `json:"organization_id"`
	Name           string          `json:"name"`
	Type           string          `json:"type,omitempty"` // room, equipment, vehicle, other
	Description    string          `json:"description,omitempty"`
	Capacity       int32           `json:"capacity,omitempty"`
	Location       string          `json:"location,omitempty"`
	IsActive       bool            `json:"is_active"`
	Metadata       json.RawMessage `json:"metadata,omitempty"`
	CreatedAt      *time.Time      `json:"created_at"`
	UpdatedAt      *time.Time      `json:"updated_at"`
}
