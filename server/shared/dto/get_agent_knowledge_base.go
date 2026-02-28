package dto

import "encore.app/server/shared"

type GetAgentKnowledgeBaseRequest struct {
	Page  int `query:"page" json:"page"`
	Limit int `query:"limit" json:"limit"`
}

type GetAgentKnowledgeBaseResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Pagination shared.PageResponse `json:"pagination"`
}
