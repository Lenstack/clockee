package entities

import (
	"encoding/json"
	"time"
)

type Subscription struct {
	Id                   string
	OrganizationId       string
	PlanId               string
	StripeSubscriptionId string
	StripeCustomerId     string
	Status               string
	CurrentPeriodStart   time.Time
	CurrentPeriodEnd     time.Time
	CancelAtPeriodEnd    bool
	CanceledAt           *time.Time
	CancelReason         *string
	TrialStart           *time.Time
	TrialEnd             *time.Time
	Seats                int
	Metadata             json.RawMessage
	CreatedAt            *time.Time
	UpdatedAt            *time.Time
	DeletedAt            *time.Time
}
