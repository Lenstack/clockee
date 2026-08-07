package dto

import "encore.app/server/shared"

// ListInventoryLotsRequest lists the organization's lots, optionally filtered by item
// and status.
type ListInventoryLotsRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	ItemId         string `query:"item_id" validate:"omitempty,uuid"`
	Status         string `query:"status" validate:"omitempty,oneof=active expired recalled depleted"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type ListInventoryLotsResponse struct {
	Code       int                     `json:"code"`
	Message    string                  `json:"message"`
	Lots       []*InventoryLotResponse `json:"lots"`
	Pagination shared.PageResponse     `json:"pagination"`
}
