package dto

import "encore.app/server/authentication/entities"

type GetInvitationsResponse struct {
	Code        int                    `json:"code"`
	Message     string                 `json:"message"`
	Invitations []*entities.Invitation `json:"invitations"`
}
