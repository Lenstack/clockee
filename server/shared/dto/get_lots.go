package dto

import "encore.app/server/shared"

// ListLotsRequest lists the organization's lots, optionally filtered by item
// and status.
type ListLotsRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	ItemId         string `query:"item_id" validate:"omitempty,uuid"`
	Status         string `query:"status" validate:"omitempty,oneof=active expired recalled depleted"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type ListLotsResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Lots       []*LotResponse      `json:"lots"`
	Pagination shared.PageResponse `json:"pagination"`
}
