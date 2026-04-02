package dto

type ResumeSubscriptionRequest struct {
	Reason string `json:"reason" validate:"required,max=500"`
}

type ResumeSubscriptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
