package entities

import "time"

type Appointment struct {
	Id             string     `json:"id"`
	UserId         string     `json:"user_id"` // Added for ownership
	OrganizationId *string    `json:"organization_id,omitempty"`
	Title          string     `json:"title"`
	Description    *string    `json:"description,omitempty"`
	StartTime      time.Time  `json:"start_time"`
	EndTime        time.Time  `json:"end_time"`
	Location       *string    `json:"location,omitempty"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}

type AppointmentEvent struct {
	Appointment Appointment `json:"appointment"`
}
