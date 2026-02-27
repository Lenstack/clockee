package dto

import (
	"time"

	"encore.app/server/shared/entities"
)

type CreateAvailabilityRequest struct {
	StaffId     string     `json:"staff_id"`
	Date        *time.Time `json:"date"`
	StartTime   *time.Time `json:"start_time,omitempty"`
	EndTime     *time.Time `json:"end_time,omitempty"`
	IsAvailable bool       `json:"is_available"`
	Reason      string     `json:"reason,omitempty"`
}

type CreateAvailabilityResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Availability *entities.Availability `json:"availability"`
}
