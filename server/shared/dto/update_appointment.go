package dto

import (
	"encoding/json"
	"time"
)

type UpdateAppointmentRequest struct {
	CustomerId    string          `json:"customer_id,omitempty"`
	StaffId       string          `json:"staff_id,omitempty"`
	ServiceId     string          `json:"service_id,omitempty"`
	ResourceId    string          `json:"resource_id,omitempty"`
	BookingPageId string          `json:"booking_page_id,omitempty"`
	Title         string          `json:"title,omitempty"`
	Description   string          `json:"description,omitempty"`
	StartTime     *time.Time      `json:"start_time,omitempty"`
	EndTime       *time.Time      `json:"end_time,omitempty"`
	Timezone      string          `json:"timezone,omitempty"`
	Location      string          `json:"location,omitempty"`
	LocationType  string          `json:"location_type,omitempty"`
	Notes         string          `json:"notes,omitempty"`
	InternalNotes string          `json:"internal_notes,omitempty"`
	CustomFields  json.RawMessage `json:"custom_fields,omitempty"`
	Metadata      json.RawMessage `json:"metadata,omitempty"`
}

type UpdateAppointmentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
