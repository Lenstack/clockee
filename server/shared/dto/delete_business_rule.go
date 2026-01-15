package dto

type DeleteBusinessRuleRequest struct {
}

type DeleteBusinessRuleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
