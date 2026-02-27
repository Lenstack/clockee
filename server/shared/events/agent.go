package events

import (
	"errors"
	"time"
)

type AgentTrigger string

const (
	AgentTriggerIncomingMessage AgentTrigger = "incoming_message"
	AgentTriggerEscalation      AgentTrigger = "escalation"
	AgentTriggerScheduling      AgentTrigger = "scheduling"
	AgentTriggerKnowledgeQuery  AgentTrigger = "knowledge_query"
)

type AgentMessagePayload struct {
	ConversationId string `json:"conversation_id"`
	MessageId      string `json:"message_id"`
	Body           string `json:"body"`
}

type AgentEscalationPayload struct {
	ConversationId  string `json:"conversation_id"`
	Reason          string `json:"reason"`
	AssignedStaffId string `json:"assigned_staff_id"`
}

type AgentSchedulingPayload struct {
	AppointmentId string    `json:"appointment_id"`
	Action        string    `json:"action"`
	ScheduledAt   time.Time `json:"scheduled_at"`
}

type AgentKnowledgePayload struct {
	Query      string `json:"query"`
	DocumentId string `json:"document_id,omitempty"`
}

// AgentEvent uses a union-style payload. Only one payload field will be set,
// determined by the Trigger field. Consumers must switch on Trigger.
type AgentEvent struct {
	BaseEvent
	AgentSessionId    string                  `json:"agent_session_id"`
	CustomerId        string                  `json:"customer_id"`
	Trigger           AgentTrigger            `json:"trigger"`
	MessagePayload    *AgentMessagePayload    `json:"message_payload,omitempty"`
	EscalationPayload *AgentEscalationPayload `json:"escalation_payload,omitempty"`
	SchedulingPayload *AgentSchedulingPayload `json:"scheduling_payload,omitempty"`
	KnowledgePayload  *AgentKnowledgePayload  `json:"knowledge_payload,omitempty"`
}

func (e AgentEvent) Validate() error {
	if e.AgentSessionId == "" {
		return errors.New("agent_session_id is required")
	}
	if e.CustomerId == "" {
		return errors.New("customer_id is required")
	}
	switch e.Trigger {
	case AgentTriggerIncomingMessage:
		if e.MessagePayload == nil {
			return errors.New("message_payload required for trigger incoming_message")
		}
	case AgentTriggerEscalation:
		if e.EscalationPayload == nil {
			return errors.New("escalation_payload required for trigger escalation")
		}
	case AgentTriggerScheduling:
		if e.SchedulingPayload == nil {
			return errors.New("scheduling_payload required for trigger scheduling")
		}
	case AgentTriggerKnowledgeQuery:
		if e.KnowledgePayload == nil {
			return errors.New("knowledge_payload required for trigger knowledge_query")
		}
	default:
		return errors.New("unknown trigger: " + string(e.Trigger))
	}
	return nil
}
