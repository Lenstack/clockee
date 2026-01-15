package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetWebhooksRequest struct {
	shared.PageRequest
}

type GetWebhooksResponse struct {
	Code     int                 `json:"code"`
	Message  string              `json:"message"`
	Webhooks []*entities.Webhook `json:"webhooks"`
	shared.PageResponse
}
