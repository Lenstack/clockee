package dto

type GetServiceRulesRequest struct {
}

type GetServiceRulesResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
