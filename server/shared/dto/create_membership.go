package dto

import (
	"encoding/json"
)

type CreateMembershipRequest struct {
	OrganizationId string           `json:"organization_id" validate:"required,uuid"`
	Name           string           `json:"name" validate:"required,max=100"`
	Description    *string          `json:"description,omitempty"`
	Price          float64          `json:"price" validate:"required,gte=0"`
	BillingCycle   string           `json:"billing_cycle" validate:"required,oneof=monthly yearly weekly daily"`
	Currency       string           `json:"currency" validate:"omitempty,iso4217"`
	TrialDays      int              `json:"trial_days" validate:"gte=0"`
	IsActive       *bool            `json:"is_active"`
	Metadata       *json.RawMessage `json:"metadata,omitempty"`
}

type CreateMembershipResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
