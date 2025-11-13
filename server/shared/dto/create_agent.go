package dto

type CreateAgentRequest struct {
}

type CreateAgentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
