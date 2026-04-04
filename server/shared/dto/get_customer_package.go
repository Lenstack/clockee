package dto

type GetCustomerPackageRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type GetCustomerPackageResponse struct {
	Code            int                    `json:"code"`
	Message         string                 `json:"message"`
	CustomerPackage *CustomerPackageResponse `json:"customer_package"`
}

type CustomerPackageResponse struct {
	Id                  string  `json:"id"`
	OrganizationId      string  `json:"organization_id"`
	CustomerId          string  `json:"customer_id"`
	PackageId           string  `json:"package_id"`
	PaymentId           *string `json:"payment_id,omitempty"`
	Status              string  `json:"status"`
	SessionsTotal       *int    `json:"sessions_total,omitempty"`
	SessionsUsed        int     `json:"sessions_used"`
	SessionsRemaining   *int    `json:"sessions_remaining,omitempty"`
	PurchasedAt         string  `json:"purchased_at"`
	ExpiresAt           *string `json:"expires_at,omitempty"`
	CancelledAt         *string `json:"cancelled_at,omitempty"`
	Notes               *string `json:"notes,omitempty"`
	CreatedAt           string  `json:"created_at"`
	UpdatedAt           string  `json:"updated_at"`
}
