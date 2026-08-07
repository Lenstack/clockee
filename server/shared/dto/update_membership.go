package dto

import (
	"encoding/json"
)

type UpdateMembershipRequest struct {
	Name         *string          `json:"name,omitempty" validate:"omitempty,max=100"`
	Description  *string          `json:"description,omitempty"`
	Price        *float64         `json:"price,omitempty" validate:"omitempty,gte=0"`
	BillingCycle *string          `json:"billing_cycle,omitempty" validate:"omitempty,oneof=monthly yearly weekly daily"`
	Currency     *string          `json:"currency,omitempty"`
	TrialDays    *int             `json:"trial_days,omitempty" validate:"omitempty,gte=0"`
	IsActive     *bool            `json:"is_active,omitempty"`
	Metadata     *json.RawMessage `json:"metadata,omitempty"`
}

type UpdateMembershipResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
