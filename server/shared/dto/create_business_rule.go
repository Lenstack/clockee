package dto

type CreateBusinessRuleRequest struct {
}

type CreateBusinessRuleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
