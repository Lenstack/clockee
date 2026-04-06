package dto

type SwitchOrganizationResponse struct {
	Code           int    `json:"code"`
	Message        string `json:"message"`
	OrganizationID string `json:"organization_id"`
}
