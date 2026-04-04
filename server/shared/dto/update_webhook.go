package dto

type UpdateWebhookRequest struct {
	Url         *string  `json:"url,omitempty"`
	EventTypes  []string `json:"event_types,omitempty"`
	Description *string  `json:"description,omitempty"`
	IsActive    *bool    `json:"is_active,omitempty"`
	RetryCount  *int     `json:"retry_count,omitempty"`
}

type UpdateWebhookResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
