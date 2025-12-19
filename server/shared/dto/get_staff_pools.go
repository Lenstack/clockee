package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetStaffPoolsRequest struct {
	shared.PageRequest
}

type GetStaffPoolsResponse struct {
	Code       int                   `json:"code"`
	Message    string                `json:"message"`
	StaffPools []*entities.StaffPool `json:"staff_pools"`
	shared.PageResponse
}
