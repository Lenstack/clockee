package events

import (
	"time"

	"github.com/google/uuid"
)

type ReviewRequestedPayload struct {
	ReviewRequestID uuid.UUID  `json:"review_request_id"`
	CustomerID      uuid.UUID  `json:"customer_id"`
	AppointmentID   uuid.UUID  `json:"appointment_id"`
	StaffID         *uuid.UUID `json:"staff_id,omitempty"`
	ServiceID       uuid.UUID  `json:"service_id"`
	SendAfter       time.Time  `json:"send_after"` // cool-down before sending invite
}

type ReviewSubmittedPayload struct {
	ReviewID      uuid.UUID  `json:"review_id"`
	CustomerID    uuid.UUID  `json:"customer_id"`
	AppointmentID *uuid.UUID `json:"appointment_id,omitempty"`
	StaffID       *uuid.UUID `json:"staff_id,omitempty"`
	ServiceID     *uuid.UUID `json:"service_id,omitempty"`
	Rating        int        `json:"rating"` // 1–5
	IsPublic      bool       `json:"is_public"`
}

type ReviewRespondedPayload struct {
	ReviewID    uuid.UUID `json:"review_id"`
	RespondedBy uuid.UUID `json:"responded_by"` // staff user ID
	Response    string    `json:"response"`
}

type ReviewEvent struct {
	BaseEvent

	ReviewRequested *ReviewRequestedPayload `json:"review_requested,omitempty"`
	ReviewSubmitted *ReviewSubmittedPayload `json:"review_submitted,omitempty"`
	ReviewResponded *ReviewRespondedPayload `json:"review_responded,omitempty"`
}
