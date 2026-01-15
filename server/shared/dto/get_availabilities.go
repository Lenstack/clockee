package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetAvailabilitiesRequest struct {
	shared.PageRequest
}

type GetAvailabilitiesResponse struct {
	Code           int32                    `json:"code"`
	Message        string                   `json:"message"`
	Availabilities []*entities.Availability `json:"availabilities"`
	shared.PageResponse
}
