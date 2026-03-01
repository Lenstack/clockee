package events

import (
	"time"
)

type ReviewRequestedPayload struct {
	ReviewRequestID string    `json:"review_request_id"`
	CustomerID      string    `json:"customer_id"`
	AppointmentID   string    `json:"appointment_id"`
	StaffID         *string   `json:"staff_id,omitempty"`
	ServiceID       string    `json:"service_id"`
	SendAfter       time.Time `json:"send_after"` // cool-down before sending invite
}

type ReviewSubmittedPayload struct {
	ReviewID      string  `json:"review_id"`
	CustomerID    string  `json:"customer_id"`
	AppointmentID *string `json:"appointment_id,omitempty"`
	StaffID       *string `json:"staff_id,omitempty"`
	ServiceID     *string `json:"service_id,omitempty"`
	Rating        int     `json:"rating"` // 1–5
	IsPublic      bool    `json:"is_public"`
}

type ReviewRespondedPayload struct {
	ReviewID    string `json:"review_id"`
	RespondedBy string `json:"responded_by"` // staff user ID
	Response    string `json:"response"`
}

type ReviewEvent struct {
	BaseEvent

	ReviewRequested *ReviewRequestedPayload `json:"review_requested,omitempty"`
	ReviewSubmitted *ReviewSubmittedPayload `json:"review_submitted,omitempty"`
	ReviewResponded *ReviewRespondedPayload `json:"review_responded,omitempty"`
}
