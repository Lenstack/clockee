package events

import (
	"errors"
	"time"
)

type SchedulingAction string

const (
	SchedulingActionCreated   SchedulingAction = "created"
	SchedulingActionUpdated   SchedulingAction = "updated"
	SchedulingActionCancelled SchedulingAction = "cancelled"
	SchedulingActionCompleted SchedulingAction = "completed"
)

type SchedulingEvent struct {
	BaseEvent
	AppointmentId string           `json:"appointment_id"`
	CustomerId    string           `json:"customer_id"`
	StaffId       string           `json:"staff_id"`
	ServiceId     string           `json:"service_id"`
	Action        SchedulingAction `json:"action"`
	ScheduledAt   time.Time        `json:"scheduled_at"`
	DurationMins  int              `json:"duration_mins"`
	Notes         string           `json:"notes,omitempty"`
}

func (e SchedulingEvent) Validate() error {
	if e.AppointmentId == "" {
		return errors.New("appointment_id is required")
	}
	if e.CustomerId == "" {
		return errors.New("customer_id is required")
	}
	if e.StaffId == "" {
		return errors.New("staff_id is required")
	}
	if e.Action == "" {
		return errors.New("action is required")
	}
	if e.DurationMins <= 0 {
		return errors.New("duration_mins must be positive")
	}
	if e.ScheduledAt.IsZero() {
		return errors.New("scheduled_at is required")
	}
	return nil
}
