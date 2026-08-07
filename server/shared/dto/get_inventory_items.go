package dto

import "encore.app/server/shared"

// ListInventoryItemsRequest lists the organization's items, optionally filtered by
// category and a free-text search over name/sku.
type ListInventoryItemsRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	Category       string `query:"category" validate:"omitempty,oneof=consumable instrument medication biosafety"`
	Search         string `query:"search"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type ListInventoryItemsResponse struct {
	Code       int                      `json:"code"`
	Message    string                   `json:"message"`
	Items      []*InventoryItemResponse `json:"items"`
	Pagination shared.PageResponse      `json:"pagination"`
}
