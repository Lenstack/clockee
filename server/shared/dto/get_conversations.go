package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetConversationsRequest struct {
	Page  int `query:"page" json:"page"`
	Limit int `query:"limit" json:"limit"`
}

type GetConversationsResponse struct {
	Code          int                      `json:"code"`
	Message       string                   `json:"message"`
	Conversations []*entities.Conversation `json:"conversations"`
	Pagination    shared.PageResponse      `json:"pagination"`
}
