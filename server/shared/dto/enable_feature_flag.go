package dto

type EnableFeatureFlagRequest struct {
	FlagKey string `json:"flag_key" validate:"required"`
}

type EnableFeatureFlagResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
