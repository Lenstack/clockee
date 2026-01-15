package dto

import "encore.app/server/shared/entities"

type GetAvailabilityExceptionRequest struct {
}

type GetAvailabilityExceptionResponse struct {
	Code                  int                             `json:"code"`
	Message               string                          `json:"message"`
	AvailabilityException *entities.AvailabilityException `json:"availability_exception"`
}
