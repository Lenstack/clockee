package dto

type CreateServiceCategoryRequest struct {
	OrganizationId string  `json:"organization_id"`
	Name           string  `json:"name"`
	Slug           string  `json:"slug"`
	Description    *string `json:"description,omitempty"`
	Color          *string `json:"color,omitempty"`
	Icon           *string `json:"icon,omitempty"`
	ImageUrl       *string `json:"image_url,omitempty"`
	SortOrder      *int    `json:"sort_order,omitempty"`
	IsActive       *bool   `json:"is_active,omitempty"`
}

type CreateServiceCategoryResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Id      string `json:"id"`
}

type ServiceCategoryResponse struct {
	Id             string  `json:"id"`
	OrganizationId string  `json:"organization_id"`
	Name           string  `json:"name"`
	Slug           string  `json:"slug"`
	Description    *string `json:"description,omitempty"`
	Color          *string `json:"color,omitempty"`
	Icon           *string `json:"icon,omitempty"`
	ImageUrl       *string `json:"image_url,omitempty"`
	SortOrder      int     `json:"sort_order"`
	IsActive       bool    `json:"is_active"`
}
