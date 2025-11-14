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
	Channel        string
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
	Type           string
	OrganizationId string
	ConversationId string
	Channel        string
	Payload        json.RawMessage
	Status         string
	Error          string
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
	ProcessedAt    *time.Time
}

type OutgoingMessagingEvent struct {
	Id             string
	Type           string
	OrganizationId string
	ConversationId string
	Channel        string
	Payload        json.RawMessage
	Status         string
	Error          string
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
	ProcessedAt    *time.Time
}
