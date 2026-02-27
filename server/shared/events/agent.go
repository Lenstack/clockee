package events

import (
	"errors"
	"time"
)

type AIAgentTrigger string

const (
	AIAgentTriggerIncomingMessage AIAgentTrigger = "incoming_message"
	AIAgentTriggerEscalation      AIAgentTrigger = "escalation"
	AIAgentTriggerScheduling      AIAgentTrigger = "scheduling"
	AIAgentTriggerKnowledgeQuery  AIAgentTrigger = "knowledge_query"
)

type AIAgentMessagePayload struct {
	ConversationId string `json:"conversation_id"`
	MessageId      string `json:"message_id"`
	Body           string `json:"body"`
}

type AIAgentEscalationPayload struct {
	ConversationId  string `json:"conversation_id"`
	Reason          string `json:"reason"`
	AssignedStaffId string `json:"assigned_staff_id"`
}

type AIAgentSchedulingPayload struct {
	AppointmentId string    `json:"appointment_id"`
	Action        string    `json:"action"`
	ScheduledAt   time.Time `json:"scheduled_at"`
}

type AIAgentKnowledgePayload struct {
	Query      string `json:"query"`
	DocumentId string `json:"document_id,omitempty"`
}

// AIAgentEvent uses a union-style payload. Only one payload field will be set,
// determined by the Trigger field. Consumers must switch on Trigger.
type AIAgentEvent struct {
	BaseEvent
	AgentSessionId    string                    `json:"agent_session_id"`
	CustomerId        string                    `json:"customer_id"`
	Trigger           AIAgentTrigger            `json:"trigger"`
	MessagePayload    *AIAgentMessagePayload    `json:"message_payload,omitempty"`
	EscalationPayload *AIAgentEscalationPayload `json:"escalation_payload,omitempty"`
	SchedulingPayload *AIAgentSchedulingPayload `json:"scheduling_payload,omitempty"`
	KnowledgePayload  *AIAgentKnowledgePayload  `json:"knowledge_payload,omitempty"`
}

func (e AIAgentEvent) Validate() error {
	if e.AgentSessionId == "" {
		return errors.New("agent_session_id is required")
	}
	if e.CustomerId == "" {
		return errors.New("customer_id is required")
	}
	switch e.Trigger {
	case AIAgentTriggerIncomingMessage:
		if e.MessagePayload == nil {
			return errors.New("message_payload required for trigger incoming_message")
		}
	case AIAgentTriggerEscalation:
		if e.EscalationPayload == nil {
			return errors.New("escalation_payload required for trigger escalation")
		}
	case AIAgentTriggerScheduling:
		if e.SchedulingPayload == nil {
			return errors.New("scheduling_payload required for trigger scheduling")
		}
	case AIAgentTriggerKnowledgeQuery:
		if e.KnowledgePayload == nil {
			return errors.New("knowledge_payload required for trigger knowledge_query")
		}
	default:
		return errors.New("unknown trigger: " + string(e.Trigger))
	}
	return nil
}
