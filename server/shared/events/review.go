package events

import (
	"errors"
	"time"
)

type ReviewEvent struct {
	BaseEvent
	ReviewId      string    `json:"review_id"`
	CustomerId    string    `json:"customer_id"`
	AppointmentId string    `json:"appointment_id"`
	StaffId       string    `json:"staff_id"`
	Rating        int       `json:"rating"`
	Comment       string    `json:"comment,omitempty"`
	SubmittedAt   time.Time `json:"submitted_at"`
}

func (e ReviewEvent) Validate() error {
	if e.ReviewId == "" {
		return errors.New("review_id is required")
	}
	if e.CustomerId == "" {
		return errors.New("customer_id is required")
	}
	if e.Rating < 1 || e.Rating > 5 {
		return errors.New("rating must be between 1 and 5")
	}
	if e.SubmittedAt.IsZero() {
		return errors.New("submitted_at is required")
	}
	return nil
}
