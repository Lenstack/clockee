package dto

import (
	"encoding/json"
	"time"
)

type PlanResponse struct {
	Id              string          `json:"id"`
	Provider        string          `json:"provider"`
	ProviderProductId string        `json:"provider_product_id"`
	ProviderPriceId   string        `json:"provider_price_id"`
	Name            string          `json:"name"`
	Description     *string         `json:"description,omitempty"`
	Price           float64         `json:"price"`
	Currency        string          `json:"currency"`
	BillingCycle    string          `json:"billing_cycle"`
	IntervalCount   int             `json:"interval_count"`
	FreeTrialDays   int             `json:"free_trial_days"`
	IsActive        bool            `json:"is_active"`
	IsPopular       bool            `json:"is_popular"`
	SortOrder       int             `json:"sort_order"`
	Metadata        json.RawMessage `json:"metadata"`
	CreatedAt       time.Time       `json:"created_at"`
	UpdatedAt       time.Time       `json:"updated_at"`
}

type GetPlanRequest struct{}

type GetPlanResponse struct {
	Code    int            `json:"code"`
	Message string         `json:"message"`
	Plan    *PlanResponse  `json:"plan"`
}
