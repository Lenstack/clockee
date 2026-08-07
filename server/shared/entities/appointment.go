package entities

import (
	"time"
)

type Appointment struct {
	Id                 string     `json:"id"`
	OrganizationId     string     `json:"organization_id"`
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
	PromoCodeId        *string    `json:"promo_code_id"`
	DiscountAmount     *float64   `json:"discount_amount"`
	Notes              *string    `json:"notes"`
	InternalNotes      *string    `json:"internal_notes"`
	Metadata           *string    `json:"metadata"`
	RecurringPatternId *string    `json:"recurring_pattern_id"`
	MeetingLink        *string    `json:"meeting_link"`
	MeetingProvider    *string    `json:"meeting_provider"`
	CancelledAt        *time.Time `json:"cancelled_at"`
	CancellationReason *string    `json:"cancellation_reason"`
	NoShowAt           *time.Time `json:"no_show_at"`
	RescheduledFrom    *string    `json:"rescheduled_from"`
	Timezone           *string    `json:"timezone"`
	CreatedAt          *time.Time `json:"created_at"`
	UpdatedAt          *time.Time `json:"updated_at"`
}

type AppointmentHistory struct {
	Id            string     `json:"id"`
	AppointmentId string     `json:"appointment_id"`
	Action        *string    `json:"action"`
	Reason        *string    `json:"reason"`
	ChangedBy     string     `json:"changed_by"`
	ChangeType    string     `json:"change_type"`
	OldValues     *string    `json:"old_values"`
	NewValues     *string    `json:"new_values"`
	CreatedAt     *time.Time `json:"created_at"`
}

type AppointmentAttendee struct {
	Id            string     `json:"id"`
	AppointmentId string     `json:"appointment_id"`
	CustomerId    string     `json:"customer_id"`
	Status        *string    `json:"status"`
	Notes         *string    `json:"notes"`
	CreatedAt     *time.Time `json:"created_at"`
	UpdatedAt     *time.Time `json:"updated_at"`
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

type RecurringPattern struct {
	Id             string     `json:"id"`
	AppointmentId  string     `json:"appointment_id"`
	Frequency      string     `json:"frequency"`
	Interval       *int       `json:"interval"`
	DaysOfWeek     *string    `json:"days_of_week"`
	DayOfMonth     *int       `json:"day_of_month"`
	MonthOfYear    *int       `json:"month_of_year"`
	EndDate        *time.Time `json:"end_date"`
	MaxOccurrences *int       `json:"max_occurrences"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}
