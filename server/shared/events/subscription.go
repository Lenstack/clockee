package events

import (
	"time"
)

// Subscription event types
const (
	EventSubscriptionCreated   = "subscription.subscription.created"
	EventSubscriptionUpdated   = "subscription.subscription.updated"
	EventSubscriptionPaused    = "subscription.subscription.paused"
	EventSubscriptionResumed   = "subscription.subscription.resumed"
	EventSubscriptionCancelled = "subscription.subscription.cancelled"
	EventSubscriptionRenewed   = "subscription.subscription.renewed"
)

// ── Payloads ─────────────────────────────────────────────────────────────────

type SubscriptionCreatedPayload struct {
	SubscriptionID string     `json:"subscription_id"`
	OrganizationID string     `json:"organization_id"`
	PlanID         string     `json:"plan_id"`
	PlanName       string     `json:"plan_name"`
	StripeSubID    string     `json:"stripe_subscription_id"`
	Status         string     `json:"status"`
	Seats          int        `json:"seats"`
	PeriodStart    time.Time  `json:"period_start"`
	PeriodEnd      time.Time  `json:"period_end"`
	TrialStart     *time.Time `json:"trial_start,omitempty"`
	TrialEnd       *time.Time `json:"trial_end,omitempty"`
	BillingCycle   string     `json:"billing_cycle"`
	CreatedAt      time.Time  `json:"created_at"`
}

type SubscriptionUpdatedPayload struct {
	SubscriptionID   string    `json:"subscription_id"`
	OrganizationID   string    `json:"organization_id"`
	PlanID           string    `json:"plan_id"`
	PlanName         string    `json:"plan_name"`
	PreviousPlanID   string    `json:"previous_plan_id,omitempty"`
	PreviousPlanName string    `json:"previous_plan_name,omitempty"`
	Status           string    `json:"status"`
	Seats            int       `json:"seats"`
	PreviousSeats    int       `json:"previous_seats,omitempty"`
	PeriodStart      time.Time `json:"period_start"`
	PeriodEnd        time.Time `json:"period_end"`
	UpdatedAt        time.Time `json:"updated_at"`
	ChangeReason     string    `json:"change_reason"`
}

type SubscriptionPausedPayload struct {
	SubscriptionID   string     `json:"subscription_id"`
	OrganizationID   string     `json:"organization_id"`
	PlanID           string     `json:"plan_id"`
	Status           string     `json:"status"`
	PauseEffectiveAt time.Time  `json:"pause_effective_at"`
	PauseExpiresAt   *time.Time `json:"pause_expires_at,omitempty"`
	Reason           string     `json:"reason"`
	PausedAt         time.Time  `json:"paused_at"`
}

type SubscriptionResumedPayload struct {
	SubscriptionID  string    `json:"subscription_id"`
	OrganizationID  string    `json:"organization_id"`
	PlanID          string    `json:"plan_id"`
	Status          string    `json:"status"`
	ResumedAt       time.Time `json:"resumed_at"`
	NextBillingDate time.Time `json:"next_billing_date"`
	Reason          string    `json:"reason"`
}

type SubscriptionCancelledPayload struct {
	SubscriptionID    string    `json:"subscription_id"`
	OrganizationID    string    `json:"organization_id"`
	PlanID            string    `json:"plan_id"`
	Status            string    `json:"status"`
	CancelAtPeriodEnd bool      `json:"cancel_at_period_end"`
	CanceledAt        time.Time `json:"canceled_at"`
	PeriodEnd         time.Time `json:"period_end"`
	Reason            string    `json:"reason"`
}

type SubscriptionRenewedPayload struct {
	SubscriptionID    string    `json:"subscription_id"`
	OrganizationID    string    `json:"organization_id"`
	PlanID            string    `json:"plan_id"`
	Status            string    `json:"status"`
	PreviousPeriodEnd time.Time `json:"previous_period_end"`
	NewPeriodStart    time.Time `json:"new_period_start"`
	NewPeriodEnd      time.Time `json:"new_period_end"`
	RenewedAt         time.Time `json:"renewed_at"`
}

// ── Fat event struct ──────────────────────────────────────────────────────────

// SubscriptionEvent is the envelope published to SubscriptionEventTopic.
// EventType (in BaseEvent) determines which payload field is populated.
// Exactly one payload field will be non-nil per event.
type SubscriptionEvent struct {
	BaseEvent

	SubscriptionCreated   *SubscriptionCreatedPayload   `json:"subscription_created,omitempty"`
	SubscriptionUpdated   *SubscriptionUpdatedPayload   `json:"subscription_updated,omitempty"`
	SubscriptionPaused    *SubscriptionPausedPayload    `json:"subscription_paused,omitempty"`
	SubscriptionResumed   *SubscriptionResumedPayload   `json:"subscription_resumed,omitempty"`
	SubscriptionCancelled *SubscriptionCancelledPayload `json:"subscription_cancelled,omitempty"`
	SubscriptionRenewed   *SubscriptionRenewedPayload   `json:"subscription_renewed,omitempty"`
}
