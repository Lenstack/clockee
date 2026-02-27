package dto

import (
	"encoding/json"
	"time"

	"encore.app/server/shared/entities"
)

type CreateAppointmentRequest struct {
	OrganizationId   string            `json:"organization_id"`
	Type             AppointmentType   `json:"type" validate:"required,oneof=one_on_one group round_robin collective one_off meeting_poll"`
	CustomerId       string            `json:"customer_id"`
	StaffId          string            `json:"staff_id,omitempty"`
	ServiceId        string            `json:"service_id"`
	ResourceId       string            `json:"resource_id,omitempty"`
	BookingPageId    string            `json:"booking_page_id,omitempty"`
	Title            string            `json:"title"`
	Description      string            `json:"description,omitempty"`
	StartTime        *time.Time        `json:"start_time"`
	EndTime          *time.Time        `json:"end_time"`
	Timezone         string            `json:"timezone"`
	Location         string            `json:"location,omitempty"`
	LocationType     string            `json:"location_type,omitempty"`
	Notes            string            `json:"notes,omitempty"`
	InternalNotes    string            `json:"internal_notes,omitempty"`
	CustomFields     json.RawMessage   `json:"custom_fields,omitempty"`
	Metadata         json.RawMessage   `json:"metadata,omitempty"`
	MaxAttendees     int               `json:"max_attendees,omitempty"`
	AllowWaitlist    bool              `json:"allow_waitlist,omitempty"`
	RecurringPattern *RecurringPattern `json:"recurring_pattern,omitempty"`
}

type CreateAppointmentResponse struct {
	Code        int                   `json:"code"`
	Message     string                `json:"message"`
	Appointment *entities.Appointment `json:"appointment"`
}

type RecurringPattern struct {
	Frequency       string     `json:"frequency"` // "daily", "weekly", "monthly", "yearly"
	Interval        int        `json:"interval"`
	DaysOfWeek      []int      `json:"days_of_week,omitempty"`
	DayOfMonth      *int       `json:"day_of_month,omitempty"`
	EndType         string     `json:"end_type"` // "date", "count", "never"
	EndDate         *time.Time `json:"end_date,omitempty"`
	OccurrenceCount *int       `json:"occurrence_count,omitempty"`
}

type AppointmentType string

const (
	AppointmentTypeOneOnOne   AppointmentType = "one_on_one"
	AppointmentTypeGroup      AppointmentType = "group"
	AppointmentTypeRoundRobin AppointmentType = "round_robin"
	AppointmentTypeCollective AppointmentType = "collective"
	AppointmentTypeOneOff     AppointmentType = "one_off"
	AppointmentTypePoll       AppointmentType = "meeting_poll"
)
