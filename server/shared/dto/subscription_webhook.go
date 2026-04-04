package dto

type RegisterWebhookRequest struct {
	URL      string   `json:"url" validate:"required,url"`
	Events   []string `json:"events" validate:"required,min=1"`
	Secret   string   `json:"secret" validate:"required"`
	Name     string   `json:"name" validate:"required,max=100"`
	IsActive bool     `json:"is_active"`
}

type RegisterWebhookResponse struct {
	Code      int    `json:"code"`
	Message   string `json:"message"`
	WebhookID string `json:"webhook_id"`
	Secret    string `json:"secret"` // Only returned once on creation
}
