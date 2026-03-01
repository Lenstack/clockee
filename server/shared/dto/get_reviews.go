package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetReviewsRequest struct {
	shared.PageRequest
}

type GetReviewsResponse struct {
	Code    int                `json:"code"`
	Message string             `json:"message"`
	Reviews []*entities.Review `json:"reviews"`
	shared.PageResponse
}
