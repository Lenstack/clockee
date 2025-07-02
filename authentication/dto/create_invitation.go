package dto

import "encore.app/authentication/entities"

type CreateInvitationRequest struct {
	Email string `json:"email"`
}

type CreateInvitationResponse struct {
	Invitation *entities.Invitation `json:"invitation"`
}
