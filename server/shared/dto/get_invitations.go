package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetInvitationsRequest struct {
	Page  int `query:"page" json:"page"`
	Limit int `query:"limit" json:"limit"`
}

type GetInvitationsResponse struct {
	Code        int                    `json:"code"`
	Message     string                 `json:"message"`
	Invitations []*entities.Invitation `json:"invitations"`
	Pagination  shared.PageResponse    `json:"pagination"`
}
