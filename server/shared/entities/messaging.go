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

type MessagingEvent struct {
	Id        string          `json:"id"`
	Payload   json.RawMessage `json:"payload"`
	CreatedAt *time.Time
}
