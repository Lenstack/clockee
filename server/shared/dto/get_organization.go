package dto

import (
	"time"
)

// OrganizationResponse is used for single organization responses
type OrganizationResponse struct {
	ID                  string     `json:"id"`
	Name                string     `json:"name"`
	Slug                string     `json:"slug"`
	LogoURL             *string    `json:"logo_url,omitempty"`
	Website             *string    `json:"website,omitempty"`
	Phone               *string    `json:"phone,omitempty"`
	Timezone            string     `json:"timezone"`
	Locale              string     `json:"locale"`
	Plan                string     `json:"plan"`
	Status              string     `json:"status"`
	OnboardingCompleted bool       `json:"onboarding_completed"`
	OnboardingStep      int        `json:"onboarding_step"`
	StripeCustomerID    *string    `json:"stripe_customer_id,omitempty"`
	StripeAccountID     *string    `json:"stripe_account_id,omitempty"`
	Metadata            []byte     `json:"metadata,omitempty"`
	Settings            []byte     `json:"settings,omitempty"`
	CreatedAt           *time.Time `json:"created_at,omitempty"`
	UpdatedAt           *time.Time `json:"updated_at,omitempty"`
}

type GetOrganizationResponse struct {
	Code         int                   `json:"code"`
	Message      string                `json:"message"`
	Organization *OrganizationResponse `json:"organization"`
}
