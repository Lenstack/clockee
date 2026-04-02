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
	PeriodStart          time.Time
	PeriodEnd            time.Time
	CancelAtPeriodEnd    bool
	CanceledAt           *time.Time
	CancelReason         *string
	TrialStart           *time.Time
	TrialEnd             *time.Time
	Seats                int
	IsPaused             bool
	PausedAt             *time.Time
	PauseExpiresAt       *time.Time
	ResumedAt            *time.Time
	PauseReason          *string
	Metadata             json.RawMessage
	CreatedAt            *time.Time
	UpdatedAt            *time.Time
	DeletedAt            *time.Time
}
