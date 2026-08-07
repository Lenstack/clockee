package dto

import "encore.app/server/shared"

type GetAgentKnowledgeBaseRequest struct {
	shared.PageRequest
}

type KnowledgeBaseEntryResponse struct {
	KnowledgeSourceID string `json:"knowledge_source_id"`
	Name              string `json:"name"`
	Type              string `json:"type"`
	Status            string `json:"status"`
	Language          string `json:"language"`
	IsActive          bool   `json:"is_active"`
	Priority          int    `json:"priority"`
	AttachedAt        string `json:"attached_at"`
}

type GetAgentKnowledgeBaseResponse struct {
	Code       int                          `json:"code"`
	Message    string                       `json:"message"`
	Entries    []*KnowledgeBaseEntryResponse `json:"entries"`
	Pagination shared.PageResponse          `json:"pagination"`
}
