package dto

import (
	"time"
)

type MeResponse struct {
	Code    int        `json:"code"`
	Message string     `json:"message"`
	Session *MeSession `json:"session"`
}

type MeSession struct {
	User          *MeUser           `json:"user"`
	Organizations []*MeOrganization `json:"organizations,omitempty"`
}

type MeUser struct {
	Id               string     `json:"id"`
	Name             string     `json:"name"`
	Email            string     `json:"email"`
	EmailVerified    bool       `json:"email_verified"`
	Image            *string    `json:"image,omitempty"`
	Role             string     `json:"role"`
	TwoFactorEnabled bool       `json:"two_factor_enabled"`
	Timezone         string     `json:"timezone"`
	Locale           string     `json:"locale"`
	LastLoginAt      *time.Time `json:"last_login_at,omitempty"`
	CreatedAt        *time.Time `json:"created_at"`
}

type MeOrganization struct {
	Id                  string          `json:"id"`
	Name                string          `json:"name"`
	Slug                string          `json:"slug"`
	Image               *string         `json:"image,omitempty"`
	Timezone            string          `json:"timezone"`
	Locale              string          `json:"locale"`
	OnboardingCompleted bool            `json:"onboarding_completed"`
	StripeConnectStatus string          `json:"stripe_connect_status,omitempty"`
	Roles               []string        `json:"roles"`
	Permissions         []string        `json:"permissions,omitempty"`
	IsCurrent           bool            `json:"is_current"`
	Subscription        *MeSubscription `json:"subscription,omitempty"`
}

type MeSubscription struct {
	PlanName           string     `json:"plan_name"`
	Status             string     `json:"status"`
	CurrentPeriodStart time.Time  `json:"current_period_start"`
	CurrentPeriodEnd   time.Time  `json:"current_period_end"`
	Seats              int        `json:"seats"`
	TrialEnd           *time.Time `json:"trial_end,omitempty"`
	CancelAtPeriodEnd  bool       `json:"cancel_at_period_end"`
}
