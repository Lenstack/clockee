package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetResourcesResponse struct {
	Code      int                  `json:"code"`
	Message   string               `json:"message"`
	Resources []*entities.Resource `json:"resources"`
	shared.PageResponse
}
