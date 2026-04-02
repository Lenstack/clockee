package dto

type PauseSubscriptionRequest struct {
	Reason string `json:"reason" validate:"required,max=500"`
}

type PauseSubscriptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
