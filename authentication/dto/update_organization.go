package dto

type UpdateOrganizationRequest struct {
	Name     string  `json:"name" validate:"required,min=3,max=32"`
	Slug     string  `json:"slug" validate:"required,min=3,max=32"`
	Image    *string `json:"image" validate:"omitempty,url"`
	Metadata *string `json:"metadata" validate:"omitempty,json"`
}

type UpdateOrganizationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
