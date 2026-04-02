package dto

// WebhookSubscriptionEvent is the event payload sent to registered webhooks
type WebhookSubscriptionEvent struct {
	EventID        string `json:"event_id"`
	EventType      string `json:"event_type"` // subscription.created | subscription.updated | subscription.deleted | subscription.paused | subscription.resumed
	SubscriptionID string `json:"subscription_id"`
	OrganizationID string `json:"organization_id"`
	Status         string `json:"status"`
	PlanID         string `json:"plan_id"`
	Seats          int    `json:"seats"`
	PeriodStart    string `json:"period_start"`
	PeriodEnd      string `json:"period_end"`
	CreatedAt      string `json:"created_at"`
	Timestamp      string `json:"timestamp"`
}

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

type ListWebhooksResponse struct {
	Code     int                   `json:"code"`
	Message  string                `json:"message"`
	Webhooks []SubscriptionWebhook `json:"webhooks"`
}

// SubscriptionWebhook represents a registered webhook for subscription events
type SubscriptionWebhook struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	URL         string   `json:"url"`
	Events      []string `json:"events"`
	IsActive    bool     `json:"is_active"`
	LastEventID *string  `json:"last_event_id"`
	CreatedAt   string   `json:"created_at"`
	UpdatedAt   string   `json:"updated_at"`
}

type TestWebhookResponse struct {
	Code         int    `json:"code"`
	Message      string `json:"message"`
	Delivered    bool   `json:"delivered"`
	ResponseCode *int   `json:"response_code"`
}
