package dto

import (
	"encoding/json"
)

type CreatePackageRequest struct {
	OrganizationId       string           `json:"organization_id" validate:"required,uuid"`
	Name                 string           `json:"name" validate:"required,max=100"`
	Description          *string          `json:"description,omitempty"`
	PackageType          string           `json:"package_type" validate:"required,oneof=sessions time_based unlimited"`
	TotalSessions        *int             `json:"total_sessions,omitempty" validate:"omitempty,gt=0"`
	ValidDays            *int             `json:"valid_days,omitempty" validate:"omitempty,gt=0"`
	Price                float64          `json:"price" validate:"required,gte=0"`
	Currency             string           `json:"currency" validate:"omitempty,iso4217"`
	ApplicableServiceIds []string         `json:"applicable_service_ids"`
	IsActive             *bool            `json:"is_active"`
	ProviderProductId    *string          `json:"provider_product_id,omitempty"`
	ProviderPriceId      *string          `json:"provider_price_id,omitempty"`
	Metadata             *json.RawMessage `json:"metadata,omitempty"`
}

type CreatePackageResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
