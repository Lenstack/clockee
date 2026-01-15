package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetBusinessRulesRequest struct {
	shared.PageRequest
}

type GetBusinessRulesResponse struct {
	Code          int                      `json:"code"`
	Message       string                   `json:"message"`
	BusinessRules []*entities.BusinessRule `json:"business_rules"`
	shared.PageResponse
}
