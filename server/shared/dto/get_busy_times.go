package dto

import (
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetBusyTimesRequest struct {
	shared.PageRequest
	StartDate *time.Time `json:"start_date"`
	EndDate   *time.Time `json:"end_date"`
}

type GetBusyTimesResponse struct {
	Code      int                  `json:"code"`
	Message   string               `json:"message"`
	BusyTimes []*entities.BusyTime `json:"busy_times"`
	shared.PageResponse
}
