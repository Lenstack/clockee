package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

// GetWebhooksRequest - request for getting webhooks
type GetWebhooksRequest struct {
	shared.PageRequest
}

// GetWebhooksResponse - response for getting webhooks
type GetWebhooksResponse struct {
	Code     int                 `json:"code"`
	Message  string              `json:"message"`
	Webhooks []*entities.Webhook `json:"webhooks"`
	shared.PageResponse
}
