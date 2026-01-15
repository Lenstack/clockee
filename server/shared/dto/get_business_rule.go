package dto

import "encore.app/server/shared/entities"

type GetBusinessRuleRequest struct {
}

type GetBusinessRuleResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	BusinessRule *entities.BusinessRule `json:"business_rule"`
}
