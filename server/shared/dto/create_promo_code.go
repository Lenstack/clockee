package dto

import (
	"time"

	"encore.app/server/shared/entities"
)

type CreatePromoCodeRequest struct {
	Code               string     `json:"code"`
	Type               string     `json:"type"`
	Value              float64    `json:"value"`
	Currency           *string    `json:"currency"`
	MaxUses            *int       `json:"max_uses"`
	MinBookingValue    *float64   `json:"min_booking_value"`
	ApplicableServices *string    `json:"applicable_services"`
	IsActive           bool       `json:"is_active"`
	StartsAt           *time.Time `json:"starts_at"`
	ExpiresAt          *time.Time `json:"expires_at"`
}

type CreatePromoCodeResponse struct {
	Code      int                 `json:"code"`
	Message   string              `json:"message"`
	PromoCode *entities.PromoCode `json:"promo_code"`
}
