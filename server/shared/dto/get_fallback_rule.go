package dto

type MessagingGetFallbackRuleRequest struct{}

type MessagingGetFallbackRuleResponse struct {
	Code    int                          `json:"code"`
	Message string                       `json:"message"`
	Rule    *MessagingFallbackRuleResponse `json:"rule"`
}
