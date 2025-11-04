package entities

import (
	"encoding/json"
	"time"
)

type Messaging struct {
	Id             string
	UserId         string
	OrganizationId string
	ConversationId string
	Platform       string
	SenderId       string
	SenderType     string
	Content        string
	MessageType    string
	Status         string
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
}

type IncomingMessagingEvent struct {
	Id             string
	EventType      string // e.g., "message_received", "message_sent"
	OrganizationId string
	ConversationId string
	Platform       string
	Payload        json.RawMessage
	Status         string
	Error          string
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
	ProcessedAt    *time.Time
}

type OutgoingMessagingEvent struct {
	Id             string
	EventType      string // e.g., "message_received", "message_sent"
	OrganizationId string
	ConversationId string
	Platform       string
	Payload        json.RawMessage
	Status         string
	Error          string
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
	ProcessedAt    *time.Time
}
