package entities

import "time"

type WaitlistEntry struct {
	Id         string
	WaitlistId string
	CustomerId string
	Position   int
	Status     string
	Notes      string
	NotifiedAt *time.Time
	ExpiresAt  *time.Time
	CreatedAt  *time.Time
	UpdatedAt  *time.Time
}
