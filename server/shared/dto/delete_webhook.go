package dto

type DeleteWebhookRequest struct {
}

type DeleteWebhookResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
