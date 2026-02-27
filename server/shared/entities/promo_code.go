package entities

import "time"

type PromoCode struct {
	Id                 string     `json:"id"`
	OrganizationId     string     `json:"organization_id"`
	Code               string     `json:"code"`
	Type               string     `json:"type"`
	Value              float64    `json:"value"`
	Currency           *string    `json:"currency"`
	MaxUses            *int       `json:"max_uses"`
	UsesCount          int        `json:"uses_count"`
	MinBookingValue    *float64   `json:"min_booking_value"`
	ApplicableServices *string    `json:"applicable_services"`
	IsActive           bool       `json:"is_active"`
	StartsAt           *time.Time `json:"starts_at"`
	ExpiresAt          *time.Time `json:"expires_at"`
	DeletedAt          *time.Time `json:"deleted_at,omitempty"`
	CreatedAt          *time.Time `json:"created_at"`
	UpdatedAt          *time.Time `json:"updated_at"`
}

type PromoCodeUsage struct {
	PromoCodeId        string  `json:"promo_code_id"`
	Code               string  `json:"code"`
	UsesCount          int     `json:"uses_count"`
	MaxUses            *int    `json:"max_uses"`
	TotalDiscountGiven float64 `json:"total_discount_given"`
	TotalAppointments  int     `json:"total_appointments"`
}
