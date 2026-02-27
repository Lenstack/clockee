package dto

import (
	"encore.app/server/shared/entities"
)

type CreateAvailabilityRequest struct {
	StaffId     string `json:"staff_id"`
	DayOfWeek   int    `json:"day_of_week"` // 0 = Sunday … 6 = Saturday
	StartTime   string `json:"start_time"`  // HH:MM or HH:MM:SS
	EndTime     string `json:"end_time"`    // HH:MM or HH:MM:SS, must be > start_time
	IsAvailable bool   `json:"is_available"`
}

type CreateAvailabilityResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Availability *entities.Availability `json:"availability"`
}
