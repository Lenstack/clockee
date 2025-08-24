package dto

type CreateOrganizationRequest struct {
	Name string `json:"name" validate:"required,min=3,max=32"`
	Slug string `json:"slug" validate:"required,min=3,max=32"`
}

type CreateOrganizationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
