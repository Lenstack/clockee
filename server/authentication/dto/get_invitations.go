package dto

import "encore.app/server/authentication/entities"

type GetInvitationsResponse struct {
	Invitations []*entities.Invitation `json:"invitations"`
}
