package entities

import "time"

type Location struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	Name           string     `json:"name"`
	Address        *string    `json:"address"`
	City           *string    `json:"city"`
	State          *string    `json:"state"`
	Country        *string    `json:"country"`
	PostalCode     *string    `json:"postal_code"`
	Timezone       *string    `json:"timezone"`
	Phone          *string    `json:"phone"`
	Email          *string    `json:"email"`
	Instructions   *string    `json:"instructions"`
	Metadata       *string    `json:"metadata"`
	IsActive       bool       `json:"is_active"`
	DeletedAt      *time.Time `json:"deleted_at,omitempty"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}
