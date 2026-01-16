package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetLocationsRequest struct {
	shared.PageRequest
}

type GetLocationsResponse struct {
	Code      int                  `json:"code"`
	Message   string               `json:"message"`
	Locations []*entities.Location `json:"locations"`
	shared.PageResponse
}
