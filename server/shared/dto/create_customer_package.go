package dto

type CreateCustomerPackageRequest struct {
	OrganizationId string  `json:"organization_id" validate:"omitempty,uuid"`
	CustomerId     string  `json:"customer_id" validate:"omitempty,uuid"`
	PackageId      string  `json:"package_id" validate:"required,uuid"`
	PaymentId      *string `json:"payment_id,omitempty" validate:"omitempty,uuid"`
	SessionsTotal  *int    `json:"sessions_total,omitempty" validate:"omitempty,gt=0"`
	ExpiresAt      *string `json:"expires_at,omitempty"`
	Notes          *string `json:"notes,omitempty"`
}

type CreateCustomerPackageResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
