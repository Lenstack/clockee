package dto

import "encoding/json"

type CreateConversationRequest struct {
	OrganizationID  string          `json:"organization_id" validate:"required,uuid"`
	CustomerID      *string         `json:"customer_id"`
	IntegrationID   *string         `json:"integration_id"`
	AgentID         *string         `json:"agent_id"`
	Channel         string          `json:"channel" validate:"required"`
	Platform        string          `json:"platform"`
	ExternalID      string          `json:"external_id"`
	ExternalUserID  string          `json:"external_user_id"`
	ExternalUserName string         `json:"external_user_name"`
	Context         json.RawMessage `json:"context"`
	Metadata        json.RawMessage `json:"metadata"`
}

type CreateConversationResponse struct {
	Code         int                   `json:"code"`
	Message      string                `json:"message"`
	Conversation *ConversationResponse `json:"conversation"`
}
