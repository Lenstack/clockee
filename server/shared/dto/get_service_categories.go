package dto

import "encore.app/server/shared"

type GetServiceCategoriesRequest struct {
	OrganizationId string `json:"organization_id"`
	shared.PageRequest
}

type GetServiceCategoriesResponse struct {
	Code       int                        `json:"code"`
	Message    string                     `json:"message"`
	Categories []*ServiceCategoryResponse `json:"categories"`
	shared.PageResponse
}
