package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetIntegrationsRequest struct {
	shared.PageRequest
}

type GetIntegrationsResponse struct {
	Code         int                     `json:"code"`
	Message      string                  `json:"message"`
	Integrations []*entities.Integration `json:"integrations"`
	shared.PageResponse
}
