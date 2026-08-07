package dto

type UpdateMembershipBenefitRequest struct {
	Type               *string  `json:"type,omitempty" validate:"omitempty,oneof=unlimited_bookings discounted_bookings priority_booking free_services credits custom"`
	ServiceId          *string  `json:"service_id,omitempty" validate:"omitempty,uuid"`
	DiscountPercentage *float64 `json:"discount_percentage,omitempty" validate:"omitempty,gte=0,lte=100"`
	CreditsPerPeriod   *int     `json:"credits_per_period,omitempty" validate:"omitempty,gt=0"`
	SessionsPerPeriod  *int     `json:"sessions_per_period,omitempty" validate:"omitempty,gt=0"`
	Description        *string  `json:"description,omitempty"`
}

type UpdateMembershipBenefitResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
