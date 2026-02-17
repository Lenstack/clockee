package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetMembersRequest struct {
	Page  int `query:"page" json:"page"`
	Limit int `query:"limit" json:"limit"`
}

type GetMembersResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Members    []*entities.Member  `json:"members"`
	Pagination shared.PageResponse `json:"pagination"`
}
