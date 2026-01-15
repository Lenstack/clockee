package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetMembersRequest struct {
	shared.PageRequest
}

type GetMembersResponse struct {
	Code    int                `json:"code"`
	Message string             `json:"message"`
	Members []*entities.Member `json:"members"`
	shared.PageResponse
}
