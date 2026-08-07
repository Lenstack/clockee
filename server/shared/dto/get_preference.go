package dto

type GetPreferenceRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type GetPreferenceResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Preference *PreferenceResponse `json:"preference"`
}
