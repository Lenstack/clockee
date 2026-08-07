package dto

type GetRecurringPatternRequest struct {
}

type GetRecurringPatternResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
