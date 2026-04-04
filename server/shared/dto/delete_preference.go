package dto

type DeletePreferenceRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type DeletePreferenceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
