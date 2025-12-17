package entities

import (
	"time"
)

type Availability struct {
	Id          string     `json:"id"`
	StaffId     string     `json:"staff_id"`
	DayOfWeek   int        `json:"day_of_week"` // 0 = Sunday, 6 = Saturday
	StartTime   *time.Time `json:"start_time"`
	EndTime     *time.Time `json:"end_time"`
	IsAvailable bool       `json:"is_available"`
	CreatedAt   *time.Time `json:"created_at"`
	UpdatedAt   *time.Time `json:"updated_at"`
}

type AvailabilityException struct {
	Id          string     `json:"id"`
	StaffId     string     `json:"staff_id"`
	Date        *time.Time `json:"date"`
	StartTime   *time.Time `json:"start_time,omitempty"`
	EndTime     *time.Time `json:"end_time,omitempty"`
	IsAvailable bool       `json:"is_available"`
	Reason      string     `json:"reason,omitempty"`
	CreatedAt   *time.Time `json:"created_at"`
	UpdatedAt   *time.Time `json:"updated_at"`
}
