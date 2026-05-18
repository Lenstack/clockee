package dto

import "encore.app/server/shared/entities"

type CreateBookingPageRequest struct {
	OrganizationId string  `json:"organization_id"`
	Name           string  `json:"name"`
	Slug           string  `json:"slug"`
	Description    *string `json:"description"`
	IsActive       bool    `json:"is_active"`
	Timezone       *string `json:"timezone"`
	Logo           *string `json:"logo"`
	CustomCss      *string `json:"custom_css"`
}

type CreateBookingPageResponse struct {
	Code        int                   `json:"code"`
	Message     string                `json:"message"`
	BookingPage *entities.BookingPage `json:"booking_page"`
}
