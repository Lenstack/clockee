package entities

import "time"

type QueueEntry struct {
	Id                   string     `json:"id"`
	OrganizationId       string     `json:"organization_id"`
	LocationId           *string    `json:"location_id,omitempty"`
	ServiceId            *string    `json:"service_id,omitempty"`
	StaffId              *string    `json:"staff_id,omitempty"`
	CustomerId           *string    `json:"customer_id,omitempty"`
	CustomerName         *string    `json:"customer_name,omitempty"`
	CustomerPhone        *string    `json:"customer_phone,omitempty"`
	Status               string     `json:"status"`
	Position             int        `json:"position"`
	EstimatedWaitMinutes *int       `json:"estimated_wait_minutes,omitempty"`
	CheckInAt            *time.Time `json:"check_in_at"`
	CalledAt             *time.Time `json:"called_at,omitempty"`
	ServingStartedAt     *time.Time `json:"serving_started_at,omitempty"`
	CompletedAt          *time.Time `json:"completed_at,omitempty"`
	CancelledAt          *time.Time `json:"cancelled_at,omitempty"`
	Notes                *string    `json:"notes,omitempty"`
	CreatedAt            *time.Time `json:"created_at"`
	UpdatedAt            *time.Time `json:"updated_at"`
}
