package entities

import (
	"encoding/json"
	"time"
)

type Subscription struct {
	Id                     string          `db:"id"`
	OrganizationId         string          `db:"organization_id"`
	PlanId                 string          `db:"plan_id"`
	Provider               string          `db:"provider"`
	ProviderSubscriptionId string          `db:"provider_subscription_id"`
	ProviderCustomerId     string          `db:"provider_customer_id"`
	ProviderPaymentMethodId *string        `db:"provider_payment_method_id"`
	Status                 string          `db:"status"`
	BillingCycle           string          `db:"billing_cycle"`
	PeriodStart            time.Time       `db:"period_start"`
	PeriodEnd              time.Time       `db:"period_end"`
	CancelAtPeriodEnd      bool            `db:"cancel_at_period_end"`
	CanceledAt             *time.Time      `db:"canceled_at"`
	CancelReason           *string         `db:"cancel_reason"`
	TrialStart             *time.Time      `db:"trial_start"`
	TrialEnd               *time.Time      `db:"trial_end"`
	Seats                  int             `db:"seats"`
	Metadata               json.RawMessage `db:"metadata"`
	CreatedAt              time.Time       `db:"created_at"`
	UpdatedAt              time.Time       `db:"updated_at"`
	DeletedAt              *time.Time      `db:"deleted_at"`
}

type SubscriptionEvent struct {
	Id              string          `db:"id"`
	SubscriptionId  string          `db:"subscription_id"`
	ProviderEventId string          `db:"provider_event_id"`
	EventType       string          `db:"event_type"`
	Payload         json.RawMessage `db:"payload"`
	Processed       bool            `db:"processed"`
	ProcessedAt     *time.Time      `db:"processed_at"`
	ErrorMessage    *string         `db:"error_message"`
	RetryCount      int             `db:"retry_count"`
	CreatedAt       time.Time       `db:"created_at"`
	UpdatedAt       time.Time       `db:"updated_at"`
}

type UsageMetric struct {
	Id            string     `db:"id"`
	OrganizationId string    `db:"organization_id"`
	MetricKey     string     `db:"metric_key"`
	PeriodStart   time.Time  `db:"period_start"`
	PeriodEnd     time.Time  `db:"period_end"`
	Value         int        `db:"value"`
	LimitValue    *int       `db:"limit_value"`
	LastResetAt   *time.Time `db:"last_reset_at"`
	CreatedAt     time.Time  `db:"created_at"`
	UpdatedAt     time.Time  `db:"updated_at"`
}

type Package struct {
	Id                   string          `db:"id"`
	OrganizationId       string          `db:"organization_id"`
	Name                 string          `db:"name"`
	Description          *string         `db:"description"`
	PackageType          string          `db:"package_type"`
	TotalSessions        *int            `db:"total_sessions"`
	ValidDays            *int            `db:"valid_days"`
	Price                float64         `db:"price"`
	Currency             string          `db:"currency"`
	ApplicableServiceIds []string        `db:"applicable_service_ids"`
	IsActive             bool            `db:"is_active"`
	ProviderProductId    *string         `db:"provider_product_id"`
	ProviderPriceId      *string         `db:"provider_price_id"`
	Metadata             json.RawMessage `db:"metadata"`
	CreatedAt            time.Time       `db:"created_at"`
	UpdatedAt            time.Time       `db:"updated_at"`
	DeletedAt            *time.Time      `db:"deleted_at"`
}

type CustomerPackage struct {
	Id              string     `db:"id"`
	OrganizationId  string     `db:"organization_id"`
	CustomerId      string     `db:"customer_id"`
	PackageId       string     `db:"package_id"`
	PaymentId       *string    `db:"payment_id"`
	Status          string     `db:"status"`
	SessionsTotal   *int       `db:"sessions_total"`
	SessionsUsed    int        `db:"sessions_used"`
	SessionsRemaining *int     `db:"sessions_remaining"`
	PurchasedAt     time.Time  `db:"purchased_at"`
	ExpiresAt       *time.Time `db:"expires_at"`
	CancelledAt     *time.Time `db:"cancelled_at"`
	Notes           *string    `db:"notes"`
	CreatedAt       time.Time  `db:"created_at"`
	UpdatedAt       time.Time  `db:"updated_at"`
}

type PackageUsage struct {
	Id                string    `db:"id"`
	CustomerPackageId string    `db:"customer_package_id"`
	EntityType        string    `db:"entity_type"`
	EntityId          string    `db:"entity_id"`
	SessionsConsumed  int       `db:"sessions_consumed"`
	CreatedAt         time.Time `db:"created_at"`
}

type Membership struct {
	Id            string          `db:"id"`
	OrganizationId string         `db:"organization_id"`
	Name          string          `db:"name"`
	Description   *string         `db:"description"`
	Price         float64         `db:"price"`
	BillingCycle  string          `db:"billing_cycle"`
	Currency      string          `db:"currency"`
	TrialDays     int             `db:"trial_days"`
	IsActive      bool            `db:"is_active"`
	Metadata      json.RawMessage `db:"metadata"`
	CreatedAt     time.Time       `db:"created_at"`
	UpdatedAt     time.Time       `db:"updated_at"`
	DeletedAt     *time.Time      `db:"deleted_at"`
}

type MembershipBenefit struct {
	Id                 string   `db:"id"`
	MembershipId       string   `db:"membership_id"`
	Type               string   `db:"type"`
	ServiceId          *string  `db:"service_id"`
	DiscountPercentage *float64 `db:"discount_percentage"`
	CreditsPerPeriod   *int     `db:"credits_per_period"`
	SessionsPerPeriod  *int     `db:"sessions_per_period"`
	Description        *string  `db:"description"`
	CreatedAt          time.Time `db:"created_at"`
	UpdatedAt          time.Time `db:"updated_at"`
}

type CustomerMembership struct {
	Id                     string     `db:"id"`
	OrganizationId         string     `db:"organization_id"`
	CustomerId             string     `db:"customer_id"`
	MembershipId           string     `db:"membership_id"`
	Status                 string     `db:"status"`
	ProviderSubscriptionId *string    `db:"provider_subscription_id"`
	ProviderPaymentMethodId *string   `db:"provider_payment_method_id"`
	CurrentPeriodStart     *time.Time `db:"current_period_start"`
	CurrentPeriodEnd       *time.Time `db:"current_period_end"`
	TrialEndsAt            *time.Time `db:"trial_ends_at"`
	CancelledAt            *time.Time `db:"cancelled_at"`
	CancelReason           *string    `db:"cancel_reason"`
	Metadata               json.RawMessage `db:"metadata"`
	CreatedAt              time.Time  `db:"created_at"`
	UpdatedAt              time.Time  `db:"updated_at"`
}
