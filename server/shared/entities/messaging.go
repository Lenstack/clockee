package entities

import (
	"encoding/json"
	"time"
)

type MessagingChannel string

const (
	MessagingChannelWhatsApp  MessagingChannel = "whatsapp"
	MessagingChannelMessenger MessagingChannel = "messenger"
	MessagingChannelTelegram  MessagingChannel = "telegram"
	MessagingChannelInstagram MessagingChannel = "instagram"
)

type MessagingStatus string

const (
	MessagingStatusReceived   MessagingStatus = "received"
	MessagingStatusProcessing MessagingStatus = "processing"
	MessagingStatusProcessed  MessagingStatus = "processed"
	MessagingStatusFailed     MessagingStatus = "failed"
)

type MessagingEventType string

const (
	IncomingEventType MessagingEventType = "incoming_message"
	OutgoingEventType MessagingEventType = "outgoing_message"
)

type MessagingSenderType string

const (
	UserSenderType     MessagingSenderType = "user"
	CustomerSenderType MessagingSenderType = "customer"
	AgentSenderType    MessagingSenderType = "agent"
	SystemSenderType   MessagingSenderType = "system"
)

type Messaging struct {
	Id          string
	Metadata    MessagingMetadata
	Content     MessagingPayload
	MessageType string
	Status      MessagingStatus
	CreatedAt   *time.Time
	UpdatedAt   *time.Time
}

type MessagingMetadata struct {
	UserId         string
	OrganizationId string
	ConversationId string
	Channel        MessagingChannel
	SenderId       string
	SenderType     MessagingSenderType
}

type MessagingPayload struct {
	Text     string
	ImageUrl string
	AudioUrl string
	FileUrl  string
	Raw      json.RawMessage
}

type MessagingEventBase struct {
	Id          string
	Type        MessagingEventType
	Message     Messaging
	Status      MessagingStatus
	Error       string
	CreatedAt   *time.Time
	UpdatedAt   *time.Time
	ProcessedAt *time.Time
}

type IncomingMessagingEvent struct {
	MessagingEventBase
}

type OutgoingMessagingEvent struct {
	MessagingEventBase
	Response OutgoingMessagePayload
}

type OutgoingMessagePayload struct {
	Text     string
	ImageUrl string
	AudioUrl string
	FileUrl  string
	Raw      json.RawMessage
}
