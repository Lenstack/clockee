package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetStaffsRequest struct {
	shared.PageRequest
}

type GetStaffsResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Staffs  []*entities.Staff `json:"staffs"`
	shared.PageResponse
}
