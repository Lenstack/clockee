package entities

import (
	"encoding/json"
	"time"
)

type Customer struct {
	Id                 string
	OrganizationId     string
	UserId             *string
	Name               string
	Email              string
	Phone              *string
	Avatar             *string
	Notes              *string
	Tags               *[]string
	CustomFields       *json.RawMessage
	StripeCustomerId   *string
	TotalBookings      int
	TotalNoShows       int
	TotalCancellations int
	TotalSpent         float64
	LastBookingAt      *time.Time
	Metadata           *json.RawMessage
	CreatedAt          *time.Time
	UpdatedAt          *time.Time
}

type CustomerUpdatedEvent struct {
	CustomerId     string
	OrganizationId string
	EventType      string
	Timestamp      *time.Time
	Before         *Customer
	After          *Customer
}
