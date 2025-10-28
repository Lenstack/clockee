package entities

import "time"

type Appointment struct {
	Id             string
	UserId         string
	CustomerId     string
	StaffId        string
	ServiceId      string
	ResourceId     string
	OrganizationId string
	Title          string
	Description    string
	StartTime      time.Time
	EndTime        time.Time
	Location       string
	Status         AppointmentStatus
	ExpiresAt      *time.Time
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
}

type AppointmentCreatedEvent struct {
	Id string
}

type AppointmentStatusEvent struct {
	Id     string
	Status AppointmentStatus
}

type AppointmentStatus string

const (
	AppointmentStatusScheduled AppointmentStatus = "scheduled"
	AppointmentStatusConfirmed AppointmentStatus = "confirmed"
	AppointmentStatusCancelled AppointmentStatus = "cancelled"
	AppointmentStatusCompleted AppointmentStatus = "completed"
	AppointmentStatusNoShow    AppointmentStatus = "no_show"
)
