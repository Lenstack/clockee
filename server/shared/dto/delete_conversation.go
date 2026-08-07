package dto

type DeleteConversationRequest struct{}

type DeleteConversationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
