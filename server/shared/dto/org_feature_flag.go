package dto

type EnableOrgFeatureFlagRequest struct {
	FlagKey string `json:"flag_key" validate:"required"`
}

type EnableOrgFeatureFlagResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type DisableOrgFeatureFlagResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
