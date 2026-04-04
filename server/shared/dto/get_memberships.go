package dto

import "encore.app/server/shared"

type GetMembershipsRequest struct {
	shared.PageRequest
	IsActive bool `query:"is_active"`
}

type GetMembershipsResponse struct {
	Code        int                 `json:"code"`
	Message     string              `json:"message"`
	Memberships []*MembershipResponse `json:"memberships"`
	Pagination  shared.PageResponse   `json:"pagination"`
}
