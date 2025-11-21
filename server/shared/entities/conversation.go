package entities

import (
	"encoding/json"
	"time"
)

// Conversation represents the conversations table (AI-powered chats)
type Conversation struct {
	Id               string
	OrganizationId   string
	CustomerId       string
	IntegrationId    string
	Channel          string
	ExternalId       string
	ExternalUserId   string
	Status           string
	AiEnabled        bool
	EscalatedToHuman bool
	EscalatedAt      *time.Time
	EscalationReason string
	AssignedTo       string
	LastMessageAt    *time.Time
	LastAIResponseAt *time.Time
	MessageCount     int
	Context          json.RawMessage
	Metadata         json.RawMessage
	CreatedAt        *time.Time
	UpdatedAt        *time.Time
	DeletedAt        *time.Time
}

type ConversationStatusEvent struct {
	ConversationId string
	OrganizationId string
	PreviousStatus string
	NewStatus      string
	Escalated      bool
	EscalatedAt    *time.Time
	AssignedTo     string
	Timestamp      *time.Time
}
