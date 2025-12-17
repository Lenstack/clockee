package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetPlansResponse struct {
	Code    int              `json:"code"`
	Message string           `json:"message"`
	Plans   []*entities.Plan `json:"plans"`
	shared.PageResponse
}
