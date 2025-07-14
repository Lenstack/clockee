package dto

import "encore.app/server/authentication/entities"

type CreateInvitationRequest struct {
	Email string `json:"email" validate:"required,email"`
	Role  string `json:"role" validate:"required,oneof=admin owner member"`
}

type CreateInvitationResponse struct {
	Code       int                  `json:"code"`
	Message    string               `json:"message"`
	Invitation *entities.Invitation `json:"invitation"`
}
