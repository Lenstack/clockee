package dto

import "encore.app/server/shared/entities"

type CreateAvailabilityExceptionRequest struct {
	StaffId     *string `json:"staff_id"`
	Date        string  `json:"date"`
	IsAvailable bool    `json:"is_available"`
	StartTime   *string `json:"start_time"`
	EndTime     *string `json:"end_time"`
	Reason      *string `json:"reason"`
}

type CreateAvailabilityExceptionResponse struct {
	Code                  int                             `json:"code"`
	Message               string                          `json:"message"`
	AvailabilityException *entities.AvailabilityException `json:"availability_exception"`
}
