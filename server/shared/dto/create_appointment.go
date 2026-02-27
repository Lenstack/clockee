package dto

import (
	"time"

	"encore.app/server/shared/entities"
)

type CreateAppointmentRequest struct {
	ServiceId       string
	StaffId         string
	CustomerId      string
	LocationId      string
	ResourceId      string
	Title           string
	Description     string
	Status          string
	Type            string
	StartTime       time.Time
	EndTime         time.Time
	DurationMinutes int
	BufferBefore    int
	BufferAfter     int
	Price           float64
	Currency        string
	Notes           string
	Timezone        string
}

type CreateAppointmentResponse struct {
	Code        int                   `json:"code"`
	Message     string                `json:"message"`
	Appointment *entities.Appointment `json:"appointment"`
}
