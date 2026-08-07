package entities

import (
	"encoding/json"
	"time"
)

type Plan struct {
	Id              string          `db:"id"`
	Provider        string          `db:"provider"`
	ProviderProductId string        `db:"provider_product_id"`
	ProviderPriceId   string        `db:"provider_price_id"`
	Name            string          `db:"name"`
	Description     *string         `db:"description"`
	Price           float64         `db:"price"`
	Currency        string          `db:"currency"`
	BillingCycle    string          `db:"billing_cycle"`
	IntervalCount   int             `db:"interval_count"`
	FreeTrialDays   int             `db:"free_trial_days"`
	IsActive        bool            `db:"is_active"`
	IsPopular       bool            `db:"is_popular"`
	SortOrder       int             `db:"sort_order"`
	Metadata        json.RawMessage `db:"metadata"`
	CreatedAt       time.Time       `db:"created_at"`
	UpdatedAt       time.Time       `db:"updated_at"`
	Features        json.RawMessage `db:"-"`
	DeletedAt       *time.Time      `db:"deleted_at"`
}

type PlanFeature struct {
	PlanId       string     `db:"plan_id"`
	FeatureKey   string     `db:"feature_key"`
	ValueType    string     `db:"value_type"`
	IntValue     *int       `db:"int_value"`
	BoolValue    *bool      `db:"bool_value"`
	IsHardLimit  bool       `db:"is_hard_limit"`
	CreatedAt    time.Time  `db:"created_at"`
	UpdatedAt    time.Time  `db:"updated_at"`
}

type Limit struct {
	Key   string
	Value int
}
