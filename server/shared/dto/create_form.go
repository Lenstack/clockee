package dto

import "encore.app/server/shared/entities"

type CreateFormRequest struct {
	OrganizationId string  `json:"organization_id" validate:"required,uuid"`
	Name           string  `json:"name"`
	Description    *string `json:"description"`
	Fields         *string `json:"fields"`
	IsActive       bool    `json:"is_active"`
}

type CreateFormResponse struct {
	Code    int            `json:"code"`
	Message string         `json:"message"`
	Form    *entities.Form `json:"form"`
}
