package dto

import (
	"encoding/json"
	"time"

	"encore.app/server/shared"
)

// GetWebhookDeliveriesRequest - request for listing webhook deliveries
type GetWebhookDeliveriesRequest struct {
	shared.PageRequest
}

// GetWebhookDeliveriesResponse - response for getting webhook deliveries
type GetWebhookDeliveriesResponse struct {
	Code       int                    `json:"code"`
	Message    string                 `json:"message"`
	Deliveries []*WebhookDeliveryItem `json:"deliveries"`
	Pagination shared.PageResponse    `json:"pagination"`
}

// WebhookDeliveryItem - individual webhook delivery item
type WebhookDeliveryItem struct {
	ID           string          `json:"id"`
	EventType    string          `json:"event_type"`
	Payload      json.RawMessage `json:"payload"`
	ResponseCode *int            `json:"response_code,omitempty"`
	Attempts     int             `json:"attempts"`
	Status       string          `json:"status"`
	DeliveredAt  *time.Time      `json:"delivered_at,omitempty"`
	NextRetryAt  *time.Time      `json:"next_retry_at,omitempty"`
	CreatedAt    *time.Time      `json:"created_at,omitempty"`
}
