package dto

type UpdateWebhookRequest struct {
}

type UpdateWebhookResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
