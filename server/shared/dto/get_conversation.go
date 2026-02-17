package dto

import (
	"encore.app/server/shared/entities"
)

type GetConversationRequest struct {
}

type GetConversationResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Conversation *entities.Conversation `json:"conversation"`
}
