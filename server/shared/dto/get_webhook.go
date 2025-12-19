package dto

import "encore.app/server/shared/entities"

type GetWebhookRequest struct {
}

type GetWebhookResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Webhook *entities.Webhook `json:"webhook"`
}
