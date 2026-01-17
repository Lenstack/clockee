package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetConversationsRequest struct {
	shared.PageRequest
}

type GetConversationsResponse struct {
	Code          int                      `json:"code"`
	Message       string                   `json:"message"`
	Conversations []*entities.Conversation `json:"conversations"`
	shared.PageResponse
}
