package dto

import "encore.app/server/shared/entities"

type GetFormRequest struct {
}

type GetFormResponse struct {
	Code    int            `json:"code"`
	Message string         `json:"message"`
	Form    *entities.Form `json:"form"`
}
