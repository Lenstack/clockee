package dto

type SetActiveOrganizationRequest struct {
	OrganizationID string `json:"organization_id" validate:"required"`
}

type SetActiveOrganizationResponse struct {
	Code           int    `json:"code"`
	Message        string `json:"message"`
	OrganizationID string `json:"organization_id"`
}
