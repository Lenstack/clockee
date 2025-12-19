package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetAvailabilityExceptionsRequest struct {
	shared.PageRequest
}

type GetAvailabilityExceptionsResponse struct {
	Code                   int                               `json:"code"`
	Message                string                            `json:"message"`
	AvailabilityExceptions []*entities.AvailabilityException `json:"availability_exceptions"`
	shared.PageResponse
}
