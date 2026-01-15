package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetBusyTimesRequest struct {
	shared.PageRequest
}

type GetBusyTimesResponse struct {
	Code      int                  `json:"code"`
	Message   string               `json:"message"`
	BusyTimes []*entities.BusyTime `json:"busy_times"`
	shared.PageResponse
}
