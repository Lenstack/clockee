package dto

import "encore.app/server/shared/entities"

type CreateFormRequest struct {
	Name        string  `json:"name"`
	Description *string `json:"description"`
	Fields      *string `json:"fields"`
	IsActive    bool    `json:"is_active"`
}

type CreateFormResponse struct {
	Code    int            `json:"code"`
	Message string         `json:"message"`
	Form    *entities.Form `json:"form"`
}
