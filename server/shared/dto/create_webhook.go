package dto

import "encore.app/server/shared/entities"

type CreateWebhookRequest struct {
	Url      string  `json:"url"`
	Events   *string `json:"events"`
	Secret   *string `json:"secret"`
	IsActive bool    `json:"is_active"`
}

type CreateWebhookResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Webhook *entities.Webhook `json:"webhook"`
}
