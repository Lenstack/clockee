package dto

type MessagingCreateFallbackRuleRequest struct {
	OrganizationID  string   `json:"organization_id" validate:"required,uuid"`
	Condition       string   `json:"condition" validate:"required"`
	Threshold       *float64 `json:"threshold"`
	Action          string   `json:"action" validate:"required"`
	TemplateMessage string   `json:"template_message"`
	NotifyStaff     *bool    `json:"notify_staff"`
	IsActive        *bool    `json:"is_active"`
	Priority        int      `json:"priority"`
}

type MessagingCreateFallbackRuleResponse struct {
	Code    int                          `json:"code"`
	Message string                       `json:"message"`
	Rule    *MessagingFallbackRuleResponse `json:"rule"`
}
