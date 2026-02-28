package dto

import "encore.app/server/shared/entities"

type DeleteConversationRequest struct {
}

type DeleteConversationResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Conversation *entities.Conversation `json:"conversation"`
}
