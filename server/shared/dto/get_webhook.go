package dto

import "encore.app/server/shared/entities"

type GetWebhookRequest struct {
}

// GetWebhookResponse is response for getting webhook (used by scheduling service)
type GetWebhookResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Webhook *entities.Webhook `json:"webhook"`
}

// OrgGetWebhookResponse is response for getting organization webhook
type OrgGetWebhookResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Webhook *entities.Webhook `json:"webhook"`
}
