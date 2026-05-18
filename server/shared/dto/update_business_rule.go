package dto

type UpdateBusinessRuleRequest struct {
	Name           string  `json:"name"`
	Type           string  `json:"type"`
	Conditions     *string `json:"conditions"`
	Actions        *string `json:"actions"`
	IsActive       bool    `json:"is_active"`
	Priority       int     `json:"priority"`
}

type UpdateBusinessRuleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
