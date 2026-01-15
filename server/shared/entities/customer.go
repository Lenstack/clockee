package entities

import (
	"encoding/json"
	"time"
)

type Customer struct {
	Id                 string          `json:"id"`
	OrganizationId     string          `json:"organization_id"`
	UserId             string          `json:"user_id,omitempty"`
	Name               string          `json:"name"`
	Email              string          `json:"email"`
	Phone              string          `json:"phone,omitempty"`
	Avatar             string          `json:"avatar,omitempty"`
	Notes              string          `json:"notes,omitempty"`
	Tags               []string        `json:"tags,omitempty"`
	CustomFields       json.RawMessage `json:"custom_fields,omitempty"`
	StripeCustomerId   string          `json:"stripe_customer_id,omitempty"`
	TotalBookings      int             `json:"total_bookings"`
	TotalNoShows       int             `json:"total_no_shows"`
	TotalCancellations int             `json:"total_cancellations"`
	TotalSpent         float64         `json:"total_spent"`
	LastBookingAt      *time.Time      `json:"last_booking_at,omitempty"`
	Metadata           json.RawMessage `json:"metadata,omitempty"`
	CreatedAt          *time.Time      `json:"created_at"`
	UpdatedAt          *time.Time      `json:"updated_at"`
}

type CustomerUpdatedEvent struct {
	CustomerId     string
	OrganizationId string
	EventType      string
	Timestamp      *time.Time
	Before         *Customer
	After          *Customer
}
