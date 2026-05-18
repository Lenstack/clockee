package dto

type MessagingDeleteFallbackRuleRequest struct{}

type MessagingDeleteFallbackRuleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
