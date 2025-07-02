package dto

type CreateOrganizationRequest struct {
	Name string `json:"name"`
	Slug string `json:"slug"`
}

type CreateOrganizationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
