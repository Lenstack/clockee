package events

import "github.com/google/uuid"

type AgentResponseGeneratedPayload struct {
	MessageID      uuid.UUID `json:"message_id"`
	ConversationID uuid.UUID `json:"conversation_id"`
	AgentID        uuid.UUID `json:"agent_id"`
	Intent         string    `json:"intent"`
	Confidence     float64   `json:"confidence"` // 0.0–1.0
	ResponseLength int       `json:"response_length"`
	LatencyMs      int64     `json:"latency_ms"`
}

type AgentBookingCreatedPayload struct {
	ConversationID uuid.UUID `json:"conversation_id"`
	AppointmentID  uuid.UUID `json:"appointment_id"`
	CustomerID     uuid.UUID `json:"customer_id"`
	ServiceID      uuid.UUID `json:"service_id"`
	Channel        string    `json:"channel"`
}

type AgentFeedbackReceivedPayload struct {
	TrainingDataID uuid.UUID  `json:"training_data_id"`
	ConversationID *uuid.UUID `json:"conversation_id,omitempty"`
	Rating         int        `json:"rating"` // 1–5
	WasEscalated   bool       `json:"was_escalated"`
	WasCorrected   bool       `json:"was_corrected"`
}

type AgentEvent struct {
	BaseEvent

	ResponseGenerated *AgentResponseGeneratedPayload `json:"response_generated,omitempty"`
	BookingCreated    *AgentBookingCreatedPayload    `json:"booking_created,omitempty"`
	FeedbackReceived  *AgentFeedbackReceivedPayload  `json:"feedback_received,omitempty"`
}
