package dto

import (
	"time"
)

type CreateAppointmentRequest struct {
	Title          string    `json:"title"`
	Description    *string   `json:"description,omitempty"`
	StartTime      time.Time `json:"start_time"`
	EndTime        time.Time `json:"end_time"`
	Location       *string   `json:"location,omitempty"`
	OrganizationID string    `json:"organization_id,omitempty"`
}

type CreateAppointmentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
