package dto

import "time"

type UpdateAppointmentRequest struct {
	Title          string    `json:"title"`
	Description    *string   `json:"description,omitempty"`
	StartTime      time.Time `json:"start_time"`
	EndTime        time.Time `json:"end_time"`
	Location       *string   `json:"location,omitempty"`
	OrganizationId *string   `json:"organization_id,omitempty"`
}

type UpdateAppointmentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
