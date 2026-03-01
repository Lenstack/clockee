package entities

import (
	"time"
)

type Service struct {
	Id                 string     `json:"id"`
	OrganizationId     string     `json:"organization_id"`
	Name               string     `json:"name"`
	Description        *string    `json:"description"`
	Category           *string    `json:"category"`
	DurationMinutes    int        `json:"duration_minutes"`
	BufferBefore       *int       `json:"buffer_before"`
	BufferAfter        *int       `json:"buffer_after"`
	Price              *float64   `json:"price"`
	Currency           *string    `json:"currency"`
	MaxCapacity        *int       `json:"max_capacity"`
	IsActive           bool       `json:"is_active"`
	RequiresApproval   bool       `json:"requires_approval"`
	Color              *string    `json:"color"`
	Metadata           *string    `json:"metadata"`
	ImageUrl           *string    `json:"image_url"`
	Visibility         *string    `json:"visibility"`
	BookingNotice      *int       `json:"booking_notice"`
	CancellationPolicy *string    `json:"cancellation_policy"`
	DeletedAt          *time.Time `json:"deleted_at,omitempty"`
	CreatedAt          *time.Time `json:"created_at"`
	UpdatedAt          *time.Time `json:"updated_at"`
}
