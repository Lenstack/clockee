package entities

import "time"

type Organization struct {
	ID                  string     `db:"id"`
	Name                string     `db:"name"`
	Slug                string     `db:"slug"`
	LogoURL             *string    `db:"logo_url"`
	CoverURL            *string    `db:"cover_url"`
	BrandColor          string     `db:"brand_color"`
	Website             *string    `db:"website"`
	Phone               *string    `db:"phone"`
	Email               *string    `db:"email"`
	Address             []byte     `db:"address"`
	SocialLinks         []byte     `db:"social_links"`
	Timezone            string     `db:"timezone"`
	Locale              string     `db:"locale"`
	Currency            string     `db:"currency"`
	Plan                string     `db:"plan"`
	Status              string     `db:"status"`
	TrialEndsAt         *time.Time `db:"trial_ends_at"`
	OwnerUserID         string     `db:"owner_user_id"`
	ParentOrgID         *string    `db:"parent_org_id"`
	WhiteLabelDomain    *string    `db:"white_label_domain"`
	OnboardingCompleted bool       `db:"onboarding_completed"`
	OnboardingStep      int        `db:"onboarding_step"`
	StripeCustomerID    *string    `db:"stripe_customer_id"`
	StripeAccountID     *string    `db:"stripe_account_id"`
	Settings            []byte     `db:"settings"`
	Metadata            []byte     `db:"metadata"`
	CreatedAt           *time.Time `db:"created_at"`
	UpdatedAt           *time.Time `db:"updated_at"`
	DeletedAt           *time.Time `db:"deleted_at"`
}
