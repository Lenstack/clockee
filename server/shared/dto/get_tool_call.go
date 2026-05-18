package dto

type GetToolCallRequest struct{}

type GetToolCallResponse struct {
	Code    int              `json:"code"`
	Message string           `json:"message"`
	Result  *ToolCallResponse `json:"result"`
}
