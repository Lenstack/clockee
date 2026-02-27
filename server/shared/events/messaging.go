package events

import (
	"time"

	"github.com/google/uuid"
)

type ConversationStartedPayload struct {
	ConversationID uuid.UUID  `json:"conversation_id"`
	IntegrationID  uuid.UUID  `json:"integration_id"`
	CustomerID     *uuid.UUID `json:"customer_id,omitempty"`
	Channel        string     `json:"channel"` // "whatsapp"|"instagram"|"telegram"|"webchat"
	ExternalUserID string     `json:"external_user_id"`
}

type InboundMessageReceivedPayload struct {
	MessageID      uuid.UUID `json:"message_id"`
	ConversationID uuid.UUID `json:"conversation_id"`
	IntegrationID  uuid.UUID `json:"integration_id"`
	Channel        string    `json:"channel"`
	ExternalID     string    `json:"external_id"` // platform message ID
	SenderID       string    `json:"sender_id"`
	MessageType    string    `json:"message_type"` // "text"|"image"|"audio"|"video"
	Content        string    `json:"content"`
	MediaURL       string    `json:"media_url,omitempty"`
}

type OutboundMessageSentPayload struct {
	MessageID      uuid.UUID `json:"message_id"`
	ConversationID uuid.UUID `json:"conversation_id"`
	SenderType     string    `json:"sender_type"` // "ai_agent"|"staff"|"system"
	Channel        string    `json:"channel"`
	ExternalID     string    `json:"external_id"`
}

type MessageDeliveryFailedPayload struct {
	MessageID      uuid.UUID `json:"message_id"`
	ConversationID uuid.UUID `json:"conversation_id"`
	Channel        string    `json:"channel"`
	ErrorCode      string    `json:"error_code"`
	ErrorMessage   string    `json:"error_message"`
	RetryCount     int       `json:"retry_count"`
}

type ConversationEscalatedPayload struct {
	ConversationID   uuid.UUID  `json:"conversation_id"`
	CustomerID       *uuid.UUID `json:"customer_id,omitempty"`
	AssignedStaffID  *uuid.UUID `json:"assigned_staff_id,omitempty"`
	EscalationReason string     `json:"escalation_reason"` // "low_confidence"|"unknown_intent"|"customer_request"
	RiskScore        int        `json:"risk_score"`        // 0-100
	EscalatedAt      time.Time  `json:"escalated_at"`
}

type ConversationResolvedPayload struct {
	ConversationID  uuid.UUID `json:"conversation_id"`
	ResolvedBy      string    `json:"resolved_by"` // "ai_agent"|"staff"
	ResolutionNotes string    `json:"resolution_notes,omitempty"`
}

type MessagingEvent struct {
	BaseEvent

	ConversationStarted    *ConversationStartedPayload    `json:"conversation_started,omitempty"`
	InboundMessageReceived *InboundMessageReceivedPayload `json:"inbound_message_received,omitempty"`
	OutboundMessageSent    *OutboundMessageSentPayload    `json:"outbound_message_sent,omitempty"`
	MessageDeliveryFailed  *MessageDeliveryFailedPayload  `json:"message_delivery_failed,omitempty"`
	ConversationEscalated  *ConversationEscalatedPayload  `json:"conversation_escalated,omitempty"`
	ConversationResolved   *ConversationResolvedPayload   `json:"conversation_resolved,omitempty"`
}
