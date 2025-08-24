package dto

type UpdateResourceRequest struct {
	ID             string `json:"id"`
	OrganizationID string `json:"organization_id"`
	Name           string `json:"name"`
	Type           string `json:"type"`
	Location       string `json:"location"`
}

type UpdateResourceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
