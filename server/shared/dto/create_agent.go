package dto

type CreateAgentRequest struct {
	Name        string `json:"name"`
	Description string `json:"description"`
}

type CreateAgentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
