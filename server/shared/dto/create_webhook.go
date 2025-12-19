package dto

type CreateWebhookRequest struct {
}

type CreateWebhookResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
