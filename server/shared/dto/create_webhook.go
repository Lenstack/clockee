package dto

import "encore.app/server/shared/entities"

type CreateWebhookRequest struct {
	Url         string   `json:"url"`
	EventTypes  []string `json:"event_types"`
	Description *string  `json:"description,omitempty"`
	Secret      *string  `json:"secret"`
	IsActive    bool     `json:"is_active"`
}

type CreateWebhookResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Secret  string            `json:"secret,omitempty"`
	Webhook *entities.Webhook `json:"webhook"`
}
