package dto

type UpdateOrganizationRequest struct {
	Name string `json:"name"`
	Slug string `json:"slug"`
}

type UpdateOrganizationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
