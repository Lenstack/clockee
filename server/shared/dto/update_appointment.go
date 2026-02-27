package dto

import (
	"time"
)

type UpdateAppointmentRequest struct {
	ServiceId          *string    `json:"service_id"`
	StaffId            *string    `json:"staff_id"`
	CustomerId         *string    `json:"customer_id"`
	LocationId         *string    `json:"location_id"`
	ResourceId         *string    `json:"resource_id"`
	Title              string     `json:"title"`
	Description        *string    `json:"description"`
	Status             string     `json:"status"`
	Type               *string    `json:"type"`
	StartTime          *time.Time `json:"start_time"`
	EndTime            *time.Time `json:"end_time"`
	DurationMinutes    *int       `json:"duration_minutes"`
	BufferBefore       *int       `json:"buffer_before"`
	BufferAfter        *int       `json:"buffer_after"`
	Price              *float64   `json:"price"`
	Currency           *string    `json:"currency"`
	Notes              *string    `json:"notes"`
	InternalNotes      *string    `json:"internal_notes"`
	Metadata           *string    `json:"metadata"`
	MeetingLink        *string    `json:"meeting_link"`
	MeetingProvider    *string    `json:"meeting_provider"`
	Timezone           *string    `json:"timezone"`
	CancellationReason *string    `json:"cancellation_reason"`
}

type UpdateAppointmentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
