package dto

type GetCustomerMembershipRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type GetCustomerMembershipResponse struct {
	Code               int                      `json:"code"`
	Message            string                   `json:"message"`
	CustomerMembership *CustomerMembershipResponse `json:"customer_membership"`
}

type CustomerMembershipResponse struct {
	Id                     string  `json:"id"`
	OrganizationId         string  `json:"organization_id"`
	CustomerId             string  `json:"customer_id"`
	MembershipId           string  `json:"membership_id"`
	Status                 string  `json:"status"`
	ProviderSubscriptionId *string `json:"provider_subscription_id,omitempty"`
	ProviderPaymentMethodId *string `json:"provider_payment_method_id,omitempty"`
	CurrentPeriodStart     *string `json:"current_period_start,omitempty"`
	CurrentPeriodEnd       *string `json:"current_period_end,omitempty"`
	TrialEndsAt            *string `json:"trial_ends_at,omitempty"`
	CancelledAt            *string `json:"cancelled_at,omitempty"`
	CancelReason           *string `json:"cancel_reason,omitempty"`
	CreatedAt              string  `json:"created_at"`
	UpdatedAt              string  `json:"updated_at"`
}
