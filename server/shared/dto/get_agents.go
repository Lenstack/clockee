package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetAgentsRequest struct {
	shared.PageRequest
}

type GetAgentsResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Agents  []*entities.Agent `json:"agents,omitempty"`
	shared.PageResponse
}
