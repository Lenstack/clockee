package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetAvailableTimesRequest struct {
	shared.PageRequest
}

type GetAvailableTimesResponse struct {
	Code           int                       `json:"code"`
	Message        string                    `json:"message"`
	AvailableTimes []*entities.AvailableTime `json:"available_times"`
	shared.PageResponse
}
