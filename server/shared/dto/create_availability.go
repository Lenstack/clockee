package dto

import (
	"time"

	"encore.app/server/shared/entities"
)

type CreateAvailabilityRequest struct {
	StaffId     string     `json:"staff_id"`
	DayOfWeek   int        `json:"day_of_week"` // 0 = Sunday … 6 = Saturday
	StartTime   *time.Time `json:"start_time"`  // HH:MM or HH:MM:SS
	EndTime     *time.Time `json:"end_time"`    // HH:MM or HH:MM:SS, must be > start_time
	IsAvailable bool       `json:"is_available"`
}

type CreateAvailabilityResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Availability *entities.Availability `json:"availability"`
}
