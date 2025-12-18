package dto

import "encore.app/server/shared/entities"

type GetAvailabilityRequest struct {
}

type GetAvailabilityResponse struct {
	Code         int32                  `json:"code"`
	Message      string                 `json:"message"`
	Availability *entities.Availability `json:"availability"`
}
