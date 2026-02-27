package dto

type UpdateWebhookRequest struct {
	Url      string  `json:"url"`
	Events   *string `json:"events"`
	Secret   *string `json:"secret"`
	IsActive bool    `json:"is_active"`
}

type UpdateWebhookResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
