package events

type InboundMessageForAgentPayload struct {
	MessageID      string `json:"message_id"`
	ConversationID string `json:"conversation_id"`
	CustomerID     string `json:"customer_id"`
	IntegrationID  string `json:"integration_id"`
	Channel        string `json:"channel"`
	SenderID       string `json:"sender_id"`
	Content        string `json:"content"`
	MessageType    string `json:"message_type"`
}

type AgentResponseGeneratedPayload struct {
	MessageID      string  `json:"message_id"`
	ConversationID string  `json:"conversation_id"`
	AgentID        string  `json:"agent_id"`
	Intent         string  `json:"intent"`
	Confidence     float64 `json:"confidence"` // 0.0–1.0
	ResponseLength int     `json:"response_length"`
	LatencyMs      int64   `json:"latency_ms"`
}

type AgentBookingCreatedPayload struct {
	ConversationID  string  `json:"conversation_id"`
	AppointmentID   string  `json:"appointment_id"`
	CustomerID      string  `json:"customer_id"`
	ServiceID       string  `json:"service_id"`
	Channel         string  `json:"channel"`

	// Optional creation fields — used when the agent creates the appointment inline.
	// If StartTime is set, handleBookingCreated will attempt DB creation.
	StartTime       *string `json:"start_time,omitempty"`       // ISO 8601
	EndTime         *string `json:"end_time,omitempty"`
	Timezone        *string `json:"timezone,omitempty"`
	DurationMinutes *int    `json:"duration_minutes,omitempty"`
}

type AgentFeedbackReceivedPayload struct {
	TrainingDataID string  `json:"training_data_id"`
	ConversationID *string `json:"conversation_id,omitempty"`
	Rating         int     `json:"rating"` // 1–5
	WasEscalated   bool    `json:"was_escalated"`
	WasCorrected   bool    `json:"was_corrected"`
}

type AgentEvent struct {
	BaseEvent

	InboundMessage    *InboundMessageForAgentPayload `json:"inbound_message,omitempty"`
	ResponseGenerated *AgentResponseGeneratedPayload `json:"response_generated,omitempty"`
	BookingCreated    *AgentBookingCreatedPayload    `json:"booking_created,omitempty"`
	FeedbackReceived  *AgentFeedbackReceivedPayload  `json:"feedback_received,omitempty"`
}
