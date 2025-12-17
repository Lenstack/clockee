package entities

import (
	"time"
)

type WaitlistEntry struct {
	Id                   string     `json:"id"`
	OrganizationId       string     `json:"organization_id"`
	CustomerId           string     `json:"customer_id"`
	ServiceId            string     `json:"service_id"`
	PreferredDate        *time.Time `json:"preferred_date,omitempty"`
	PreferredTimeStart   *time.Time `json:"preferred_time_start,omitempty"`
	PreferredTimeEnd     *time.Time `json:"preferred_time_end,omitempty"`
	PreferredStaffId     string     `json:"preferred_staff_id,omitempty"`
	Notified             bool       `json:"notified"`
	NotifiedAt           *time.Time `json:"notified_at,omitempty"`
	AppointmentCreatedId string     `json:"appointment_created_id,omitempty"`
	ExpiresAt            time.Time  `json:"expires_at"`
	Priority             int        `json:"priority"`
	Notes                string     `json:"notes,omitempty"`
	CreatedAt            *time.Time `json:"created_at"`
	UpdatedAt            *time.Time `json:"updated_at"`
}
