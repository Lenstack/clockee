package dto

import "encore.app/server/shared/entities"

type CreateBusinessRuleRequest struct {
	OrganizationId string  `json:"organization_id" validate:"required,uuid"`
	Name           string  `json:"name"`
	Type           string  `json:"type"`
	Conditions     *string `json:"conditions"`
	Actions        *string `json:"actions"`
	IsActive       bool    `json:"is_active"`
	Priority       int     `json:"priority"`
}

type CreateBusinessRuleResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	BusinessRule *entities.BusinessRule `json:"business_rule"`
}
