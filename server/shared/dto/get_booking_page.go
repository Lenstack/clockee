package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetBookingPageRequest struct {
}

type GetBookingPageResponse struct {
	Code        int                   `json:"code"`
	Message     string                `json:"message"`
	BookingPage *entities.BookingPage `json:"booking_page"`
	shared.PageResponse
}
