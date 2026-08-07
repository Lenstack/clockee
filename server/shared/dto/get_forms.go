package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetFormsRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
	shared.PageRequest
}

type GetFormsResponse struct {
	Code    int              `json:"code"`
	Message string           `json:"message"`
	Forms   []*entities.Form `json:"forms"`
	shared.PageResponse
}
