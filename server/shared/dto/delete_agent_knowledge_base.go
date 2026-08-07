package dto

type DeleteAgentKnowledgeBaseRequest struct {
	KnowledgeSourceID string `query:"knowledge_source_id" validate:"required,uuid"`
}

type DeleteAgentKnowledgeBaseResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
