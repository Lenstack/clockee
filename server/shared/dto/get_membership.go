package dto

type GetMembershipRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type GetMembershipResponse struct {
	Code       int               `json:"code"`
	Message    string            `json:"message"`
	Membership *MembershipResponse `json:"membership"`
}

type MembershipResponse struct {
	Id             string  `json:"id"`
	OrganizationId string  `json:"organization_id"`
	Name           string  `json:"name"`
	Description    *string `json:"description,omitempty"`
	Price          float64 `json:"price"`
	BillingCycle   string  `json:"billing_cycle"`
	Currency       string  `json:"currency"`
	TrialDays      int     `json:"trial_days"`
	IsActive       bool    `json:"is_active"`
	CreatedAt      string  `json:"created_at"`
	UpdatedAt      string  `json:"updated_at"`
}
