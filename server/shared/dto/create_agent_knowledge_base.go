package dto

type CreateAgentKnowledgeBaseRequest struct {
	KnowledgeSourceID string `json:"knowledge_source_id" validate:"required,uuid"`
	Priority          int    `json:"priority"`
	IsActive          bool   `json:"is_active"`
}

type CreateAgentKnowledgeBaseResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
