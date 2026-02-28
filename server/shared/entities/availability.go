package entities

import (
	"time"
)

type Availability struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	StaffId        *string    `json:"staff_id"`
	DayOfWeek      int        `json:"day_of_week"`
	StartTime      time.Time  `json:"start_time"`
	EndTime        time.Time  `json:"end_time"`
	IsAvailable    bool       `json:"is_available"`
	DeletedAt      *time.Time `json:"deleted_at,omitempty"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}

type AvailabilityException struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	StaffId        *string    `json:"staff_id"`
	Date           string     `json:"date"`
	IsAvailable    bool       `json:"is_available"`
	StartTime      *string    `json:"start_time"`
	EndTime        *string    `json:"end_time"`
	Reason         *string    `json:"reason"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}

type AvailableTime struct {
	StartTime time.Time `json:"start_time"`
	EndTime   time.Time `json:"end_time"`
}
