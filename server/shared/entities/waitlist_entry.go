package entities

import "time"

type WaitlistEntry struct {
	Id         string     `json:"id"`
	WaitlistId string     `json:"waitlist_id"`
	CustomerId string     `json:"customer_id"`
	Position   int        `json:"position"`
	Status     string     `json:"status"`
	Notes      *string    `json:"notes"`
	NotifiedAt *time.Time `json:"notified_at"`
	ExpiresAt  *time.Time `json:"expires_at"`
	CreatedAt  *time.Time `json:"created_at"`
	UpdatedAt  *time.Time `json:"updated_at"`
}
