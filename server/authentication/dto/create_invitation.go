package dto

import "encore.app/server/authentication/entities"

type CreateInvitationRequest struct {
	Email string `json:"email" validate:"required,email"`
	Role  string `json:"role" validate:"required,oneof=admin owner member"`
}

type CreateInvitationResponse struct {
	Invitation *entities.Invitation `json:"invitation"`
}
