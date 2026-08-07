package dto

import (
	"time"

	"encore.app/server/shared"
)

type GetOrganizationsRequest struct {
	Page  int `query:"page" json:"page"`
	Limit int `query:"limit" json:"limit"`
}

// OrganizationItem is used for listing organizations with member info
type OrganizationItem struct {
	ID                  string     `json:"id"`
	Name                string     `json:"name"`
	Slug                string     `json:"slug"`
	LogoURL             *string    `json:"logo_url,omitempty"`
	Website             *string    `json:"website,omitempty"`
	Phone               *string    `json:"phone,omitempty"`
	Email               *string    `json:"email,omitempty"`
	Timezone            string     `json:"timezone"`
	Locale              string     `json:"locale"`
	Plan                string     `json:"plan"`
	Status              string     `json:"status"`
	OnboardingCompleted bool       `json:"onboarding_completed"`
	OnboardingStep      int        `json:"onboarding_step"`
	StripeCustomerID    *string    `json:"stripe_customer_id,omitempty"`
	StripeAccountID     *string    `json:"stripe_account_id,omitempty"`
	CreatedAt           *time.Time `json:"created_at,omitempty"`
	UpdatedAt           *time.Time `json:"updated_at,omitempty"`
	Role                string     `json:"role"`
	Permissions         []string   `json:"permissions,omitempty"`
}

type GetOrganizationsResponse struct {
	Code          int                 `json:"code"`
	Message       string              `json:"message"`
	Organizations []*OrganizationItem `json:"organizations"`
	Pagination    shared.PageResponse `json:"pagination"`
}
