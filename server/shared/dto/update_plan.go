package dto

import (
	"encoding/json"
)

type UpdatePlanRequest struct {
	Name          *string          `json:"name,omitempty" validate:"omitempty,max=100"`
	Description   *string          `json:"description,omitempty"`
	Price         *float64         `json:"price,omitempty" validate:"omitempty,gte=0"`
	Currency      *string          `json:"currency,omitempty"`
	BillingCycle  *string          `json:"billing_cycle,omitempty" validate:"omitempty,oneof=monthly yearly weekly daily"`
	IntervalCount *int             `json:"interval_count,omitempty" validate:"omitempty,gt=0"`
	FreeTrialDays *int             `json:"free_trial_days,omitempty" validate:"omitempty,gte=0"`
	IsActive      *bool            `json:"is_active,omitempty"`
	IsPopular     *bool            `json:"is_popular,omitempty"`
	SortOrder     *int             `json:"sort_order,omitempty"`
	Metadata      *json.RawMessage `json:"metadata,omitempty"`
}

type UpdatePlanResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
