package entities

import (
	"time"
)

type Customer struct {
	Id                 string     `json:"id"`
	OrganizationId     string     `json:"organization_id"`
	UserId             *string    `json:"user_id"`
	Name               string     `json:"name"`
	Email              string     `json:"email"`
	Phone              *string    `json:"phone"`
	Avatar             *string    `json:"avatar"`
	Notes              *string    `json:"notes"`
	Tags               *string    `json:"tags"`
	CustomFields       *string    `json:"custom_fields"`
	StripeCustomerId   *string    `json:"stripe_customer_id"`
	TotalBookings      *int       `json:"total_bookings"`
	TotalNoShows       *int       `json:"total_no_shows"`
	TotalCancellations *int       `json:"total_cancellations"`
	TotalSpent         *float64   `json:"total_spent"`
	LastBookingAt      *time.Time `json:"last_booking_at"`
	Metadata           *string    `json:"metadata"`
	DeletedAt          *time.Time `json:"deleted_at,omitempty"`
	CreatedAt          *time.Time `json:"created_at"`
	UpdatedAt          *time.Time `json:"updated_at"`
}
