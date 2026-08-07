package dto

type GetMembershipBenefitsRequest struct {
	MembershipId string `json:"membership_id" validate:"required,uuid"`
}

type MembershipBenefitResponse struct {
	Id                 string   `json:"id"`
	MembershipId       string   `json:"membership_id"`
	Type               string   `json:"type"`
	ServiceId          *string  `json:"service_id,omitempty"`
	DiscountPercentage *float64 `json:"discount_percentage,omitempty"`
	CreditsPerPeriod   *int     `json:"credits_per_period,omitempty"`
	SessionsPerPeriod  *int     `json:"sessions_per_period,omitempty"`
	Description        *string  `json:"description,omitempty"`
	CreatedAt          string   `json:"created_at"`
	UpdatedAt          string   `json:"updated_at"`
}

type GetMembershipBenefitsResponse struct {
	Code     int                        `json:"code"`
	Message  string                     `json:"message"`
	Benefits []*MembershipBenefitResponse `json:"benefits"`
}
