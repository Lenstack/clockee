package entities

import (
	"time"
)

type BookingPage struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	Name           string     `json:"name"`
	Slug           string     `json:"slug"`
	Description    *string    `json:"description"`
	IsActive       bool       `json:"is_active"`
	Timezone       *string    `json:"timezone"`
	Logo           *string    `json:"logo"`
	CustomCss      *string    `json:"custom_css"`
	Metadata       *string    `json:"metadata"`
	DeletedAt      *time.Time `json:"deleted_at,omitempty"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}
