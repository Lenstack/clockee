package entities

import (
	"encoding/json"
	"time"
)

type Organization struct {
	Id                            string
	Name                          string
	Slug                          string
	Image                         *string
	Website                       *string
	Phone                         *string
	Address                       *string
	Timezone                      string
	Locale                        string
	StripeCustomerId              *string
	StripeAccountId               *string
	StripeConnectStatus           string
	StripeConnectDetailsSubmitted bool
	StripeConnectChargesEnabled   bool
	StripeConnectPayoutsEnabled   bool
	StripeConnectOnboardedAt      *time.Time
	OnboardingCompleted           bool
	OnboardingStep                int
	Metadata                      json.RawMessage
	Settings                      json.RawMessage
	CreatedAt                     *time.Time
	UpdatedAt                     *time.Time
	DeletedAt                     *time.Time
}
