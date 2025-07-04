package dto

import "encore.app/authentication/entities"

type CreateInvitationRequest struct {
	Email string `json:"email" validate:"required,email"`
}

type CreateInvitationResponse struct {
	Invitation *entities.Invitation `json:"invitation"`
}
