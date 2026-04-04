package dto

import (
	"encoding/json"
)

type UpdatePackageRequest struct {
	Name                 *string          `json:"name,omitempty" validate:"omitempty,max=100"`
	Description          *string          `json:"description,omitempty"`
	PackageType          *string          `json:"package_type,omitempty" validate:"omitempty,oneof=sessions time_based unlimited"`
	TotalSessions        *int             `json:"total_sessions,omitempty" validate:"omitempty,gt=0"`
	ValidDays            *int             `json:"valid_days,omitempty" validate:"omitempty,gt=0"`
	Price                *float64         `json:"price,omitempty" validate:"omitempty,gte=0"`
	Currency             *string          `json:"currency,omitempty"`
	ApplicableServiceIds *[]string        `json:"applicable_service_ids,omitempty"`
	IsActive             *bool            `json:"is_active,omitempty"`
	ProviderProductId    *string          `json:"provider_product_id,omitempty"`
	ProviderPriceId      *string          `json:"provider_price_id,omitempty"`
	Metadata             *json.RawMessage `json:"metadata,omitempty"`
}

type UpdatePackageResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
