package dto

import "encoding/json"

type SendMessageRequest struct {
	OrganizationID string          `json:"organization_id" validate:"required,uuid"`
	SenderType     string          `json:"sender_type" validate:"required"`
	SenderID       *string         `json:"sender_id"`
	Content        string          `json:"content" validate:"required"`
	MessageType    string          `json:"message_type"`
	MediaURL       string          `json:"media_url"`
	MediaURLs      []string        `json:"media_urls"`
	MediaType      string          `json:"media_type"`
	Role           string          `json:"role"`
	Metadata       json.RawMessage `json:"metadata"`
}

type SendMessageResponse struct {
	Code    int              `json:"code"`
	Message string           `json:"message"`
	Result  *MessageResponse `json:"result"`
}
