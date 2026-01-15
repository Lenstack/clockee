package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetBookingPagesRequest struct {
	shared.PageRequest
}

type GetBookingPagesResponse struct {
	Code         int                     `json:"code"`
	Message      string                  `json:"message"`
	BookingPages []*entities.BookingPage `json:"booking_pages"`
	shared.PageResponse
}
