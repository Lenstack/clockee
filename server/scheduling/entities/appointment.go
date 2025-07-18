package entities

import "time"

type Appointment struct {
	Id        string
	Title     string
	CreatedAt *time.Time
	UpdatedAt *time.Time
}

type AppointmentCreatedEvent struct {
	Appointment Appointment `json:"appointment"`
}
