package events

import (
	"time"

	"github.com/google/uuid"
)

// AppointmentStatus mirrors the DB enum — defined once, used everywhere.
type AppointmentStatus string

const (
	AppointmentStatusScheduled   AppointmentStatus = "scheduled"
	AppointmentStatusConfirmed   AppointmentStatus = "confirmed"
	AppointmentStatusCancelled   AppointmentStatus = "cancelled"
	AppointmentStatusCompleted   AppointmentStatus = "completed"
	AppointmentStatusNoShow      AppointmentStatus = "no_show"
	AppointmentStatusRescheduled AppointmentStatus = "rescheduled"
)

// ── Payloads ─────────────────────────────────────────────────────────────────
// Each payload struct carries ONLY domain data — metadata lives in BaseEvent.

type AppointmentBookedPayload struct {
	AppointmentID uuid.UUID         `json:"appointment_id"`
	CustomerID    uuid.UUID         `json:"customer_id"`
	StaffID       *uuid.UUID        `json:"staff_id,omitempty"`
	ServiceID     uuid.UUID         `json:"service_id"`
	BookingPageID *uuid.UUID        `json:"booking_page_id,omitempty"`
	Title         string            `json:"title"`
	StartTime     time.Time         `json:"start_time"`
	EndTime       time.Time         `json:"end_time"`
	Timezone      string            `json:"timezone"`
	LocationType  string            `json:"location_type"`
	Status        AppointmentStatus `json:"status"`
	PromoCodeID   *uuid.UUID        `json:"promo_code_id,omitempty"`
	// Amount as string — avoids IEEE-754 float precision loss across service boundaries
	Amount   string `json:"amount"`
	Currency string `json:"currency"`
	Source   string `json:"source"` // "web" | "ai_agent" | "api" | "staff"
}

type AppointmentConfirmedPayload struct {
	AppointmentID uuid.UUID `json:"appointment_id"`
	CustomerID    uuid.UUID `json:"customer_id"`
	StaffID       uuid.UUID `json:"staff_id"`
	ConfirmedBy   uuid.UUID `json:"confirmed_by"`
	ConfirmedAt   time.Time `json:"confirmed_at"`
}

type AppointmentCancelledPayload struct {
	AppointmentID      uuid.UUID         `json:"appointment_id"`
	CustomerID         uuid.UUID         `json:"customer_id"`
	StaffID            *uuid.UUID        `json:"staff_id,omitempty"`
	ServiceID          uuid.UUID         `json:"service_id"`
	CancelledBy        uuid.UUID         `json:"cancelled_by"`
	CancelledByRole    string            `json:"cancelled_by_role"` // "customer" | "staff" | "system"
	CancellationReason string            `json:"cancellation_reason"`
	PreviousStatus     AppointmentStatus `json:"previous_status"`
	OriginalStartTime  time.Time         `json:"original_start_time"`
	RefundEligible     bool              `json:"refund_eligible"`
}

type AppointmentRescheduledPayload struct {
	AppointmentID     uuid.UUID  `json:"appointment_id"`
	CustomerID        uuid.UUID  `json:"customer_id"`
	StaffID           *uuid.UUID `json:"staff_id,omitempty"`
	NewStartTime      time.Time  `json:"new_start_time"`
	NewEndTime        time.Time  `json:"new_end_time"`
	PreviousStartTime time.Time  `json:"previous_start_time"`
	PreviousEndTime   time.Time  `json:"previous_end_time"`
	RescheduledBy     uuid.UUID  `json:"rescheduled_by"`
}

type AppointmentCompletedPayload struct {
	AppointmentID   uuid.UUID  `json:"appointment_id"`
	CustomerID      uuid.UUID  `json:"customer_id"`
	StaffID         *uuid.UUID `json:"staff_id,omitempty"`
	ServiceID       uuid.UUID  `json:"service_id"`
	DurationMinutes int        `json:"duration_minutes"`
	CompletedAt     time.Time  `json:"completed_at"`
}

type AppointmentNoShowPayload struct {
	AppointmentID uuid.UUID  `json:"appointment_id"`
	CustomerID    uuid.UUID  `json:"customer_id"`
	StaffID       *uuid.UUID `json:"staff_id,omitempty"`
	MarkedBy      uuid.UUID  `json:"marked_by"`
}

type WaitlistSlotAvailablePayload struct {
	ServiceID       uuid.UUID  `json:"service_id"`
	StaffID         *uuid.UUID `json:"staff_id,omitempty"`
	AvailableDate   time.Time  `json:"available_date"`
	WaitlistEntryID uuid.UUID  `json:"waitlist_entry_id"`
	CustomerID      uuid.UUID  `json:"customer_id"`
}

type StaffAssignedPayload struct {
	AppointmentID uuid.UUID `json:"appointment_id"`
	StaffID       uuid.UUID `json:"staff_id"`
	PoolID        uuid.UUID `json:"pool_id"`
	Strategy      string    `json:"strategy"` // "round_robin" | "least_busy" | "skill_based"
}

type MeetingPollFinalizedPayload struct {
	PollID         uuid.UUID `json:"poll_id"`
	WinnerOptionID uuid.UUID `json:"winner_option_id"`
	StartTime      time.Time `json:"start_time"`
	EndTime        time.Time `json:"end_time"`
	VoteCount      int       `json:"vote_count"`
}

// ── Fat event struct ──────────────────────────────────────────────────────────

// SchedulingEvent is the envelope published to SchedulingEventTopic.
// EventType (in BaseEvent) determines which payload field is populated.
// Exactly one payload field will be non-nil per event.
type SchedulingEvent struct {
	BaseEvent

	AppointmentBooked      *AppointmentBookedPayload      `json:"appointment_booked,omitempty"`
	AppointmentConfirmed   *AppointmentConfirmedPayload   `json:"appointment_confirmed,omitempty"`
	AppointmentCancelled   *AppointmentCancelledPayload   `json:"appointment_cancelled,omitempty"`
	AppointmentRescheduled *AppointmentRescheduledPayload `json:"appointment_rescheduled,omitempty"`
	AppointmentCompleted   *AppointmentCompletedPayload   `json:"appointment_completed,omitempty"`
	AppointmentNoShow      *AppointmentNoShowPayload      `json:"appointment_no_show,omitempty"`
	WaitlistSlotAvailable  *WaitlistSlotAvailablePayload  `json:"waitlist_slot_available,omitempty"`
	StaffAssigned          *StaffAssignedPayload          `json:"staff_assigned,omitempty"`
	MeetingPollFinalized   *MeetingPollFinalizedPayload   `json:"meeting_poll_finalized,omitempty"`
}
