package entities

import "time"

type Subscription struct {
	Id                   string
	OrganizationId       string
	Plan                 string
	ReferenceId          string
	StripeCustomerId     *string
	StripeSubscriptionId *string
	Status               *string
	PeriodStart          *time.Time
	PeriodEnd            *time.Time
	CancelAtPeriodEnd    *bool
	Seats                *int
	CreatedAt            *time.Time
	UpdatedAt            *time.Time
}
