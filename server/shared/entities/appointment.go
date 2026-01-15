package entities

import (
	"encoding/json"
	"time"
)

type Appointment struct {
	Id                 string            `json:"id"`
	OrganizationId     string            `json:"organization_id"`
	CustomerId         string            `json:"customer_id"`
	StaffId            string            `json:"staff_id,omitempty"`
	ServiceId          string            `json:"service_id"`
	ResourceId         string            `json:"resource_id,omitempty"`
	BookingPageId      string            `json:"booking_page_id,omitempty"`
	Title              string            `json:"title"`
	Description        string            `json:"description,omitempty"`
	StartTime          time.Time         `json:"start_time"`
	EndTime            time.Time         `json:"end_time"`
	Timezone           string            `json:"timezone"`
	Location           string            `json:"location,omitempty"`
	LocationType       string            `json:"location_type,omitempty"`
	Status             AppointmentStatus `json:"status"`
	CancellationReason string            `json:"cancellation_reason,omitempty"`
	CancelledBy        string            `json:"cancelled_by,omitempty"`
	CancelledAt        *time.Time        `json:"cancelled_at,omitempty"`
	ConfirmedAt        *time.Time        `json:"confirmed_at,omitempty"`
	CheckedInAt        *time.Time        `json:"checked_in_at,omitempty"`
	CompletedAt        *time.Time        `json:"completed_at,omitempty"`
	MeetingUrl         string            `json:"meeting_url,omitempty"`
	CalendarEventId    string            `json:"calendar_event_id,omitempty"`
	Notes              string            `json:"notes,omitempty"`
	InternalNotes      string            `json:"internal_notes,omitempty"`
	CustomFields       json.RawMessage   `json:"custom_fields,omitempty"`
	Metadata           json.RawMessage   `json:"metadata,omitempty"`
	CreatedAt          *time.Time        `json:"created_at"`
	UpdatedAt          *time.Time        `json:"updated_at"`
	DeletedAt          *time.Time        `json:"deleted_at,omitempty"`
}

type AppointmentHistory struct {
	Id                string            `json:"id"`
	AppointmentId     string            `json:"appointment_id"`
	Action            AppointmentStatus `json:"action"`
	PerformedBy       string            `json:"performed_by,omitempty"`
	PreviousStartTime *time.Time        `json:"previous_start_time,omitempty"`
	PreviousEndTime   *time.Time        `json:"previous_end_time,omitempty"`
	PreviousStaffId   string            `json:"previous_staff_id,omitempty"`
	Reason            string            `json:"reason,omitempty"`
	Metadata          json.RawMessage   `json:"metadata,omitempty"`
	CreatedAt         *time.Time        `json:"created_at"`
}

type RecurringPattern struct {
	Id                 string     `json:"id"`
	AppointmentId      string     `json:"appointment_id"`
	Frequency          string     `json:"frequency"` // daily, weekly, monthly, yearly
	Interval           int        `json:"interval"`
	DaysOfWeek         []int      `json:"days_of_week,omitempty"`
	DayOfMonth         int        `json:"day_of_month,omitempty"`
	EndType            string     `json:"end_type"` // date, count, never
	EndDate            *time.Time `json:"end_date,omitempty"`
	OccurrenceCount    int        `json:"occurrence_count,omitempty"`
	OccurrencesCreated int        `json:"occurrences_created"`
	CreatedAt          *time.Time `json:"created_at"`
	UpdatedAt          *time.Time `json:"updated_at"`
}

type GroupAppointment struct {
	Id               string     `json:"id"`
	AppointmentId    string     `json:"appointment_id"`
	MaxAttendees     int        `json:"max_attendees"`
	CurrentAttendees int        `json:"current_attendees"`
	AllowWaitlist    bool       `json:"allow_waitlist"`
	WaitlistCount    int        `json:"waitlist_count"`
	CreatedAt        *time.Time `json:"created_at"`
	UpdatedAt        *time.Time `json:"updated_at"`
}

type AppointmentAttendee struct {
	Id            string            `json:"id"`
	AppointmentId string            `json:"appointment_id"`
	CustomerId    string            `json:"customer_id"`
	Status        AppointmentStatus `json:"status"`
	CheckedIn     bool              `json:"checked_in"`
	CheckedInAt   *time.Time        `json:"checked_in_at,omitempty"`
	CreatedAt     *time.Time        `json:"created_at"`
	UpdatedAt     *time.Time        `json:"updated_at"`
}

type AppointmentStatus string

const (
	AppointmentStatusCreated     = "created"
	AppointmentStatusConfirmed   = "confirmed"
	AppointmentStatusRescheduled = "rescheduled"
	AppointmentStatusCancelled   = "cancelled"
	AppointmentStatusCompleted   = "completed"
	AppointmentStatusNoShow      = "no_show"
	AppointmentStatusCheckedIn   = "checked_in"
)

type AppointmentCreatedEvent struct{}

type AppointmentStatusEvent struct{}
