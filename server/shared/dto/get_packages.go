package dto

import "encore.app/server/shared"

type GetPackagesRequest struct {
	shared.PageRequest
	IsActive bool `query:"is_active"`
}

type GetPackagesResponse struct {
	Code       int               `json:"code"`
	Message    string            `json:"message"`
	Packages   []*PackageResponse `json:"packages"`
	Pagination shared.PageResponse `json:"pagination"`
}
