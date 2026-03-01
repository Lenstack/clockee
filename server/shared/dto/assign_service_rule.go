package dto

type AssignServiceRuleRequest struct {
	BusinessRuleId string `json:"business_rule_id"`
}

type AssignServiceRuleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
