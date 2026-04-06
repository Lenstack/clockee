package dto

import (
	"encoding/json"

	"encore.app/server/shared"
)

// ============================================================================
// CONVERSATIONS (messaging microservice)
// ============================================================================

type GetConversationsRequest struct {
	shared.PageRequest
	CustomerID    string `query:"customer_id"`
	IntegrationID string `query:"integration_id"`
	AgentID       string `query:"agent_id"`
	Channel       string `query:"channel"`
	Status        string `query:"status"`
	Escalated     *bool  `query:"escalated"`
	AssignedTo    string `query:"assigned_to"`
}

type ConversationResponse struct {
	ID                     string          `json:"id"`
	OrganizationID         string          `json:"organization_id"`
	CustomerID             *string         `json:"customer_id"`
	IntegrationID          *string         `json:"integration_id"`
	AgentID                *string         `json:"agent_id"`
	Channel                string          `json:"channel"`
	Platform               string          `json:"platform"`
	ExternalID             string          `json:"external_id"`
	ExternalThreadID       *string         `json:"external_thread_id"`
	ExternalUserID         string          `json:"external_user_id"`
	ExternalUserName       string          `json:"external_user_name"`
	Status                 string          `json:"status"`
	AIEnabled              bool            `json:"ai_enabled"`
	EscalatedToHuman       bool            `json:"escalated_to_human"`
	EscalatedAt            *string         `json:"escalated_at"`
	EscalationReason       string          `json:"escalation_reason"`
	AssignedTo             *string         `json:"assigned_to"`
	LastMessageAt          string          `json:"last_message_at"`
	LastAIResponseAt       *string         `json:"last_ai_response_at"`
	ResolvedAt             *string         `json:"resolved_at"`
	HandedOffAt            *string         `json:"handed_off_at"`
	MessageCount           int             `json:"message_count"`
	TurnCount              int             `json:"turn_count"`
	Intent                 string          `json:"intent"`
	ActiveBookingSessionID *string         `json:"active_booking_session_id"`
	ResultingEntityType    string          `json:"resulting_entity_type"`
	ResultingEntityID      *string         `json:"resulting_entity_id"`
	Context                json.RawMessage `json:"context"`
	Metadata               json.RawMessage `json:"metadata"`
	CreatedAt              string          `json:"created_at"`
	UpdatedAt              string          `json:"updated_at"`
}

type GetConversationsResponse struct {
	Code          int                     `json:"code"`
	Message       string                  `json:"message"`
	Conversations []*ConversationResponse `json:"conversations"`
	Pagination    shared.PageResponse     `json:"pagination"`
}

type GetConversationRequest struct {
	ConversationID string `query:"conversation_id" validate:"required,uuid"`
}

type GetConversationResponse struct {
	Code         int                   `json:"code"`
	Message      string                `json:"message"`
	Conversation *ConversationResponse `json:"conversation"`
}

type UpdateConversationRequest struct {
	ConversationID   string          `json:"conversation_id" validate:"required,uuid"`
	AgentID          *string         `json:"agent_id"`
	Status           string          `json:"status"`
	AIEnabled        *bool           `json:"ai_enabled"`
	EscalatedToHuman *bool           `json:"escalated_to_human"`
	EscalationReason string          `json:"escalation_reason"`
	AssignedTo       *string         `json:"assigned_to"`
	Intent           string          `json:"intent"`
	Context          json.RawMessage `json:"context"`
	Metadata         json.RawMessage `json:"metadata"`
}

type UpdateConversationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// ============================================================================
// MESSAGES (messaging microservice)
// ============================================================================

type GetMessagesRequest struct {
	shared.PageRequest
	ConversationID string `query:"conversation_id" validate:"required,uuid"`
	SenderType     string `query:"sender_type"`
	Role           string `query:"role"`
}

type MessageResponse struct {
	ID                string          `json:"id"`
	ConversationID    string          `json:"conversation_id"`
	OrganizationID    string          `json:"organization_id"`
	Role              string          `json:"role"`
	SenderType        string          `json:"sender_type"`
	SenderID          *string         `json:"sender_id"`
	Content           string          `json:"content"`
	MessageType       string          `json:"message_type"`
	MediaURL          string          `json:"media_url"`
	MediaURLs         []string        `json:"media_urls"`
	MediaType         string          `json:"media_type"`
	ExternalID        string          `json:"external_id"`
	ExternalMessageID string          `json:"external_message_id"`
	Status            string          `json:"status"`
	DeliveredAt       *string         `json:"delivered_at"`
	ReadAt            *string         `json:"read_at"`
	ErrorMessage      string          `json:"error_message"`
	AIIntent          string          `json:"ai_intent"`
	AIEntities        json.RawMessage `json:"ai_entities"`
	AIConfidence      *float64        `json:"ai_confidence"`
	AIProcessedAt     *string         `json:"ai_processed_at"`
	RequiresHuman     bool            `json:"requires_human"`
	FunctionCall      json.RawMessage `json:"function_call"`
	FunctionResult    json.RawMessage `json:"function_result"`
	TokensUsed        *int            `json:"tokens_used"`
	LatencyMs         *int            `json:"latency_ms"`
	Metadata          json.RawMessage `json:"metadata"`
	CreatedAt         string          `json:"created_at"`
	UpdatedAt         string          `json:"updated_at"`
}

type GetMessagesResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Messages []*MessageResponse `json:"messages"`
	Total    int                `json:"total"`
}

type GetMessageRequest struct {
	MessageID string `query:"message_id" validate:"required,uuid"`
}

type GetMessageResponse struct {
	Code    int              `json:"code"`
	Message string           `json:"message"`
	Result  *MessageResponse `json:"result"`
}

// ============================================================================
// AI BOOKING SESSIONS (messaging microservice)
// ============================================================================

type GetBookingSessionsRequest struct {
	shared.PageRequest
	ConversationID string `query:"conversation_id"`
	CustomerID     string `query:"customer_id"`
	Status         string `query:"status"`
}

type BookingSessionResponse struct {
	ID                    string          `json:"id"`
	OrganizationID        string          `json:"organization_id"`
	ConversationID        string          `json:"conversation_id"`
	CustomerID            *string         `json:"customer_id"`
	Status                string          `json:"status"`
	CurrentStep           int             `json:"current_step"`
	SelectedServiceID     *string         `json:"selected_service_id"`
	SelectedStaffID       *string         `json:"selected_staff_id"`
	SelectedLocationID    *string         `json:"selected_location_id"`
	SelectedStartTime     *string         `json:"selected_start_time"`
	SelectedEndTime       *string         `json:"selected_end_time"`
	SelectedTimezone      string          `json:"selected_timezone"`
	CollectedName         string          `json:"collected_name"`
	CollectedEmail        string          `json:"collected_email"`
	CollectedPhone        string          `json:"collected_phone"`
	CustomFields          json.RawMessage `json:"custom_fields"`
	PromoCode             string          `json:"promo_code"`
	PromoDiscountAmount   *float64        `json:"promo_discount_amount"`
	SlotsOffered          json.RawMessage `json:"slots_offered"`
	ConfirmationSentAt    *string         `json:"confirmation_sent_at"`
	ConfirmationExpiresAt *string         `json:"confirmation_expires_at"`
	ConfirmedAt           *string         `json:"confirmed_at"`
	ResultingEntityID     *string         `json:"resulting_entity_id"`
	ResultingEntityType   string          `json:"resulting_entity_type"`
	AIConfidence          *float64        `json:"ai_confidence"`
	AttemptCount          int             `json:"attempt_count"`
	LastError             string          `json:"last_error"`
	AbandonReason         string          `json:"abandon_reason"`
	ExpiresAt             string          `json:"expires_at"`
	CreatedAt             string          `json:"created_at"`
	UpdatedAt             string          `json:"updated_at"`
}

type GetBookingSessionsResponse struct {
	Code     int                       `json:"code"`
	Message  string                    `json:"message"`
	Sessions []*BookingSessionResponse `json:"sessions"`
	Total    int                       `json:"total"`
}

type GetBookingSessionRequest struct {
	SessionID string `query:"session_id" validate:"required,uuid"`
}

type GetBookingSessionResponse struct {
	Code    int                     `json:"code"`
	Message string                  `json:"message"`
	Session *BookingSessionResponse `json:"session"`
}

type UpdateBookingSessionRequest struct {
	SessionID          string          `json:"session_id" validate:"required,uuid"`
	Status             string          `json:"status"`
	CurrentStep        *int            `json:"current_step"`
	SelectedServiceID  *string         `json:"selected_service_id"`
	SelectedStaffID    *string         `json:"selected_staff_id"`
	SelectedLocationID *string         `json:"selected_location_id"`
	SelectedStartTime  *string         `json:"selected_start_time"`
	SelectedEndTime    *string         `json:"selected_end_time"`
	SelectedTimezone   *string         `json:"selected_timezone"`
	CollectedName      *string         `json:"collected_name"`
	CollectedEmail     *string         `json:"collected_email"`
	CollectedPhone     *string         `json:"collected_phone"`
	CustomFields       json.RawMessage `json:"custom_fields"`
	PromoCode          *string         `json:"promo_code"`
	SlotsOffered       json.RawMessage `json:"slots_offered"`
	ResultingEntityID  *string         `json:"resulting_entity_id"`
	AIConfidence       *float64        `json:"ai_confidence"`
	LastError          *string         `json:"last_error"`
}

type UpdateBookingSessionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// ============================================================================
// AI TOOL CALLS (messaging microservice)
// ============================================================================

type GetToolCallsRequest struct {
	shared.PageRequest
	ConversationID string `query:"conversation_id"`
	AgentID        string `query:"agent_id"`
	ToolName       string `query:"tool_name"`
	Success        *bool  `query:"success"`
}

type ToolCallResponse struct {
	ID             string          `json:"id"`
	OrganizationID string          `json:"organization_id"`
	ConversationID string          `json:"conversation_id"`
	MessageID      *string         `json:"message_id"`
	AgentID        string          `json:"agent_id"`
	SessionID      *string         `json:"session_id"`
	ToolName       string          `json:"tool_name"`
	InputParams    json.RawMessage `json:"input_params"`
	OutputResult   json.RawMessage `json:"output_result"`
	Success        *bool           `json:"success"`
	ErrorMessage   string          `json:"error_message"`
	DurationMs     *int            `json:"duration_ms"`
	CreatedAt      string          `json:"created_at"`
}

type GetToolCallsResponse struct {
	Code      int                 `json:"code"`
	Message   string              `json:"message"`
	ToolCalls []*ToolCallResponse `json:"tool_calls"`
	Total     int                 `json:"total"`
}

// ============================================================================
// AI FALLBACK RULES (messaging microservice)
// ============================================================================

type GetMessagingFallbackRulesRequest struct {
	shared.PageRequest
	AgentID  string `query:"agent_id"`
	IsActive *bool  `query:"is_active"`
}

type MessagingFallbackRuleResponse struct {
	ID              string   `json:"id"`
	OrganizationID  string   `json:"organization_id"`
	Condition       string   `json:"condition"`
	Threshold       *float64 `json:"threshold"`
	Action          string   `json:"action"`
	TemplateMessage string   `json:"template_message"`
	NotifyStaff     bool     `json:"notify_staff"`
	IsActive        bool     `json:"is_active"`
	Priority        int      `json:"priority"`
	CreatedAt       string   `json:"created_at"`
	UpdatedAt       string   `json:"updated_at"`
}

type GetMessagingFallbackRulesResponse struct {
	Code       int                              `json:"code"`
	Message    string                           `json:"message"`
	Rules      []*MessagingFallbackRuleResponse `json:"rules"`
	Pagination shared.PageResponse              `json:"pagination"`
}

// ============================================================================
// AI AGENT METRICS (messaging microservice)
// ============================================================================

type GetMessagingAgentMetricsRequest struct {
	shared.PageRequest
	AgentID   string `query:"agent_id"`
	StartDate string `query:"start_date"`
	EndDate   string `query:"end_date"`
}

type MessagingAgentMetricsResponse struct {
	ID                     string   `json:"id"`
	OrganizationID         string   `json:"organization_id"`
	AgentID                string   `json:"agent_id"`
	MetricDate             string   `json:"metric_date"`
	ConversationsTotal     int      `json:"conversations_total"`
	ConversationsConverted int      `json:"conversations_converted"`
	ConversationsHandedOff int      `json:"conversations_handed_off"`
	MessagesSent           int      `json:"messages_sent"`
	AvgTurnsToConvert      *float64 `json:"avg_turns_to_convert"`
	AvgLatencyMs           *int     `json:"avg_latency_ms"`
	TokensUsed             int      `json:"tokens_used"`
	RevenueGenerated       float64  `json:"revenue_generated"`
	CreatedAt              string   `json:"created_at"`
}

type GetMessagingAgentMetricsResponse struct {
	Code    int                              `json:"code"`
	Message string                           `json:"message"`
	Metrics []*MessagingAgentMetricsResponse `json:"metrics"`
	Total   int                              `json:"total"`
}
