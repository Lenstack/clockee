package dto

import (
	"encore.app/server/shared/entities"
)

type CreateConversationRequest struct {
}

type CreateConversationResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Conversation *entities.Conversation `json:"conversation"`
}
