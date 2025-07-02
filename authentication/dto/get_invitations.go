package dto

import "encore.app/authentication/entities"

type GetInvitationsResponse struct {
	Invitations []*entities.Invitation `json:"invitations"`
}
