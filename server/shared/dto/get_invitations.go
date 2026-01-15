package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetInvitationsRequest struct {
	shared.PageRequest
}

type GetInvitationsResponse struct {
	Code        int                    `json:"code"`
	Message     string                 `json:"message"`
	Invitations []*entities.Invitation `json:"invitations"`
	shared.PageResponse
}
