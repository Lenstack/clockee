package dto

import (
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetAvailableTimesRequest struct {
	shared.PageRequest
	ServiceId string     `json:"service_id"`
	StaffId   string     `json:"staff_id"`
	StartDate *time.Time `json:"start_date"`
	EndDate   *time.Time `json:"end_date"`
	Timezone  string     `json:"timezone"`
}

type GetAvailableTimesResponse struct {
	Code           int                       `json:"code"`
	Message        string                    `json:"message"`
	AvailableTimes []*entities.AvailableTime `json:"available_times"`
	shared.PageResponse
}
