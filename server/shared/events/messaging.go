package events

import (
	"errors"
	"time"
)

type MessagingChannel string

const (
	MessagingChannelWhatsApp MessagingChannel = "whatsapp"
	MessagingChannelSMS      MessagingChannel = "sms"
	MessagingChannelEmail    MessagingChannel = "email"
	MessagingChannelInApp    MessagingChannel = "in_app"
)

type MessagingMessageType string

const (
	MessagingMessageTypeText     MessagingMessageType = "text"
	MessagingMessageTypeImage    MessagingMessageType = "image"
	MessagingMessageTypeAudio    MessagingMessageType = "audio"
	MessagingMessageTypeDocument MessagingMessageType = "document"
	MessagingMessageTypeTemplate MessagingMessageType = "template"
)

type IncomingMessagingEvent struct {
	BaseEvent
	MessageId      string               `json:"message_id"`
	ConversationId string               `json:"conversation_id"`
	CustomerId     string               `json:"customer_id"`
	Channel        MessagingChannel     `json:"channel"`
	MessageType    MessagingMessageType `json:"message_type"`
	Body           string               `json:"body,omitempty"`
	MediaUrl       string               `json:"media_url,omitempty"`
	ProviderRef    string               `json:"provider_ref"`
	ReceivedAt     time.Time            `json:"received_at"`
}

func (e IncomingMessagingEvent) Validate() error {
	if e.MessageId == "" {
		return errors.New("message_id is required")
	}
	if e.ConversationId == "" {
		return errors.New("conversation_id is required")
	}
	if e.CustomerId == "" {
		return errors.New("customer_id is required")
	}
	if e.Channel == "" {
		return errors.New("channel is required")
	}
	if e.MessageType == MessagingMessageTypeText && e.Body == "" {
		return errors.New("body is required for text messages")
	}
	if e.ReceivedAt.IsZero() {
		return errors.New("received_at is required")
	}
	return nil
}

type OutgoingMessagingEvent struct {
	BaseEvent
	MessageId      string               `json:"message_id"`
	ConversationId string               `json:"conversation_id"`
	CustomerId     string               `json:"customer_id"`
	Channel        MessagingChannel     `json:"channel"`
	MessageType    MessagingMessageType `json:"message_type"`
	Body           string               `json:"body,omitempty"`
	MediaUrl       string               `json:"media_url,omitempty"`
	TemplateId     string               `json:"template_id,omitempty"`
	TemplateVars   map[string]string    `json:"template_vars,omitempty"`
	ScheduledAt    *time.Time           `json:"scheduled_at,omitempty"`
}

func (e OutgoingMessagingEvent) Validate() error {
	if e.MessageId == "" {
		return errors.New("message_id is required")
	}
	if e.CustomerId == "" {
		return errors.New("customer_id is required")
	}
	if e.Channel == "" {
		return errors.New("channel is required")
	}
	if e.MessageType == MessagingMessageTypeTemplate && e.TemplateId == "" {
		return errors.New("template_id is required for template messages")
	}
	return nil
}
