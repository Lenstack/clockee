package dto

type MessagingUpdateFallbackRuleRequest struct {
	Condition       string   `json:"condition"`
	Threshold       *float64 `json:"threshold"`
	Action          string   `json:"action"`
	TemplateMessage string   `json:"template_message"`
	NotifyStaff     *bool    `json:"notify_staff"`
	IsActive        *bool    `json:"is_active"`
	Priority        int      `json:"priority"`
}

type MessagingUpdateFallbackRuleResponse struct {
	Code    int                          `json:"code"`
	Message string                       `json:"message"`
	Rule    *MessagingFallbackRuleResponse `json:"rule"`
}
