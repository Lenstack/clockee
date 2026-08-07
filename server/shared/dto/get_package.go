package dto

type GetPackageRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type GetPackageResponse struct {
	Code    int             `json:"code"`
	Message string          `json:"message"`
	Package *PackageResponse `json:"package"`
}

type PackageResponse struct {
	Id                   string   `json:"id"`
	OrganizationId       string   `json:"organization_id"`
	Name                 string   `json:"name"`
	Description          *string  `json:"description,omitempty"`
	PackageType          string   `json:"package_type"`
	TotalSessions        *int     `json:"total_sessions,omitempty"`
	ValidDays            *int     `json:"valid_days,omitempty"`
	Price                float64  `json:"price"`
	Currency             string   `json:"currency"`
	ApplicableServiceIds []string `json:"applicable_service_ids"`
	IsActive             bool     `json:"is_active"`
	ProviderProductId    *string  `json:"provider_product_id,omitempty"`
	ProviderPriceId      *string  `json:"provider_price_id,omitempty"`
	CreatedAt            string   `json:"created_at"`
	UpdatedAt            string   `json:"updated_at"`
}
