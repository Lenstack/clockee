package entities

import (
	"time"
)

type Resource struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	Name           string     `json:"name"`
	Description    *string    `json:"description"`
	Type           *string    `json:"type"`
	Quantity       *int       `json:"quantity"`
	IsActive       bool       `json:"is_active"`
	Metadata       *string    `json:"metadata"`
	Color          *string    `json:"color"`
	ImageUrl       *string    `json:"image_url"`
	DeletedAt      *time.Time `json:"deleted_at,omitempty"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}
