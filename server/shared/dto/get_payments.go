package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetPaymentsResponse struct {
	Code     int                 `json:"code"`
	Message  string              `json:"message"`
	Payments []*entities.Payment `json:"payments"`
	shared.PageResponse
}
