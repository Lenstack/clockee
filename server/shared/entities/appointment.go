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

// AppointmentEvent represents an event related to an appointment.
type AppointmentEvent struct {
	Id   string
	Type AppointmentEventType
}

type AppointmentStatus string

const (
	AppointmentStatusScheduled AppointmentStatus = "scheduled"
	AppointmentStatusConfirmed AppointmentStatus = "confirmed"
	AppointmentStatusCancelled AppointmentStatus = "cancelled"
	AppointmentStatusCompleted AppointmentStatus = "completed"
	AppointmentStatusNoShow    AppointmentStatus = "no_show"
)

type AppointmentEventType string

const (
	AppointmentEventCreated     AppointmentEventType = "appointment.created"
	AppointmentEventCancelled   AppointmentEventType = "appointment.cancelled"
	AppointmentEventRescheduled AppointmentEventType = "appointment.rescheduled"
	AppointmentEventConfirmed   AppointmentEventType = "appointment.confirmed"
	AppointmentEventCompleted   AppointmentEventType = "appointment.completed"
	AppointmentEventNoShow      AppointmentEventType = "appointment.no_show"
)
