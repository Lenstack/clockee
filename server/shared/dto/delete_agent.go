package dto

type DeleteAgentRequest struct {
}

type DeleteAgentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
