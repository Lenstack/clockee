package entities

import (
	"time"
)

type Staff struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	UserId         *string    `json:"user_id"`
	Name           string     `json:"name"`
	Email          *string    `json:"email"`
	Phone          *string    `json:"phone"`
	Avatar         *string    `json:"avatar"`
	Bio            *string    `json:"bio"`
	Title          *string    `json:"title"`
	Role           *string    `json:"role"`
	IsActive       bool       `json:"is_active"`
	Timezone       *string    `json:"timezone"`
	WorkingHours   *string    `json:"working_hours"`
	Services       *string    `json:"services"`
	Metadata       *string    `json:"metadata"`
	DeletedAt      *time.Time `json:"deleted_at,omitempty"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}
