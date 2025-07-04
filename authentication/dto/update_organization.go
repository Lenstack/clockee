package dto

type UpdateOrganizationRequest struct {
	Name string `json:"name" validate:"required,min=3,max=32"`
	Slug string `json:"slug" validate:"required,min=3,max=32"`
}

type UpdateOrganizationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
