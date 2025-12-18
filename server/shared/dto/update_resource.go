package dto

type UpdateResourceRequest struct {
	ID             string `json:"id"`
	OrganizationID string `json:"organization_id"`
	Name           string `json:"name"`
	Description    string `json:"description"`
	Capacity       int    `json:"capacity"`
	Type           string `json:"type"`
	Location       string `json:"location"`
	IsActive       bool   `json:"is_active"`
}

type UpdateResourceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
