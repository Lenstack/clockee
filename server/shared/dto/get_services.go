package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetServicesRequest struct {
	shared.PageRequest
}

type GetServicesResponse struct {
	Code     int                 `json:"code"`
	Message  string              `json:"message"`
	Services []*entities.Service `json:"services"`
	shared.PageResponse
}
