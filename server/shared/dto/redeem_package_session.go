package dto

type RedeemPackageSessionRequest struct {
	OrganizationId     string `json:"organization_id" validate:"required,uuid"`
	CustomerPackageId  string `json:"customer_package_id" validate:"required,uuid"`
	EntityType         string `json:"entity_type" validate:"required"`
	EntityId           string `json:"entity_id" validate:"required,uuid"`
	SessionsConsumed   int    `json:"sessions_consumed" validate:"gt=0"`
}

type RedeemPackageSessionResponse struct {
	Code              int    `json:"code"`
	Message           string `json:"message"`
	SessionsRemaining *int   `json:"sessions_remaining,omitempty"`
}
