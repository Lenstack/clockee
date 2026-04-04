package dto

type GetSubscriptionRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type GetSubscriptionResponse struct {
	Code         int                `json:"code"`
	Message      string             `json:"message"`
	Subscription *SubscriptionResponse `json:"subscription"`
}

type SubscriptionResponse struct {
	Id                   string  `json:"id"`
	OrganizationId       string  `json:"organization_id"`
	PlanId               string  `json:"plan_id"`
	Provider             string  `json:"provider"`
	ProviderSubscriptionId string `json:"provider_subscription_id"`
	ProviderCustomerId   string  `json:"provider_customer_id"`
	Status               string  `json:"status"`
	BillingCycle         string  `json:"billing_cycle"`
	PeriodStart          string  `json:"period_start"`
	PeriodEnd            string  `json:"period_end"`
	CancelAtPeriodEnd    bool    `json:"cancel_at_period_end"`
	CanceledAt           *string `json:"canceled_at,omitempty"`
	CancelReason         *string `json:"cancel_reason,omitempty"`
	TrialStart           *string `json:"trial_start,omitempty"`
	TrialEnd             *string `json:"trial_end,omitempty"`
	Seats                int     `json:"seats"`
	IsPaused             bool    `json:"is_paused"`
	PausedAt             *string `json:"paused_at,omitempty"`
	PauseExpiresAt       *string `json:"pause_expires_at,omitempty"`
	ResumedAt            *string `json:"resumed_at,omitempty"`
	PauseReason          *string `json:"pause_reason,omitempty"`
	CreatedAt            string  `json:"created_at"`
	UpdatedAt            string  `json:"updated_at"`
}
