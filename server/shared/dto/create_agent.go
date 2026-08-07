package dto

import (
	"encoding/json"

	"encore.app/server/shared"
)

// ============================================================================
// AGENTS (agents microservice - authoritative config store)
// ============================================================================

type CreateAgentRequest struct {
	OrganizationID      string          `json:"organization_id" validate:"required,uuid"`
	Name                string          `json:"name" validate:"required"`
	Description         string          `json:"description"`
	Type                string          `json:"type" validate:"required,oneof=booking support followup reminder upsell review_request onboarding custom"`
	Status              string          `json:"status" validate:"omitempty,oneof=active paused training error archived"`
	Platform            string          `json:"platform"`
	Provider            string          `json:"provider" validate:"required,oneof=openai anthropic google mistral cohere custom"`
	ModelName           string          `json:"model_name"`
	APIKey              string          `json:"api_key"`
	Temperature         float64         `json:"temperature"`
	MaxTokens           int             `json:"max_tokens"`
	MaxContextMessages  int             `json:"max_context_messages"`
	SystemPrompt        string          `json:"system_prompt"`
	GreetingMessage     string          `json:"greeting_message"`
	FallbackMessage     string          `json:"fallback_message"`
	OutOfScopeMessage   string          `json:"out_of_scope_message"`
	AllowedToolNames    []string        `json:"allowed_tool_names"`
	PrimaryLanguage     string          `json:"primary_language"`
	AdditionalLanguages []string        `json:"additional_languages"`
	AutoDetectLanguage  bool            `json:"auto_detect_language"`
	AllowedServiceIDs   []string        `json:"allowed_service_ids"`
	AllowedLocationIDs  []string        `json:"allowed_location_ids"`
	Timezone            string          `json:"timezone"`
	HandoffEnabled      bool            `json:"handoff_enabled"`
	HandoffAfterTurns   int             `json:"handoff_after_turns"`
	HandoffOnKeywords   []string        `json:"handoff_on_keywords"`
	IsActive            bool            `json:"is_active"`
	IsDefault           bool            `json:"is_default"`
	IsConfigured        bool            `json:"is_configured"`
	Metadata            json.RawMessage `json:"metadata"`
}

type CreateAgentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	AgentID string `json:"agent_id"`
}

type UpdateAgentRequest struct {
	AgentID             string          `json:"agent_id" validate:"required,uuid"`
	Name                string          `json:"name"`
	Description         string          `json:"description"`
	Type                string          `json:"type"`
	Status              string          `json:"status"`
	Platform            string          `json:"platform"`
	Provider            string          `json:"provider"`
	ModelName           string          `json:"model_name"`
	APIKey              string          `json:"api_key"`
	Temperature         *float64        `json:"temperature"`
	MaxTokens           *int            `json:"max_tokens"`
	MaxContextMessages  *int            `json:"max_context_messages"`
	SystemPrompt        string          `json:"system_prompt"`
	GreetingMessage     string          `json:"greeting_message"`
	FallbackMessage     string          `json:"fallback_message"`
	OutOfScopeMessage   string          `json:"out_of_scope_message"`
	AllowedToolNames    []string        `json:"allowed_tool_names"`
	PrimaryLanguage     string          `json:"primary_language"`
	AdditionalLanguages []string        `json:"additional_languages"`
	AutoDetectLanguage  *bool           `json:"auto_detect_language"`
	AllowedServiceIDs   []string        `json:"allowed_service_ids"`
	AllowedLocationIDs  []string        `json:"allowed_location_ids"`
	Timezone            string          `json:"timezone"`
	HandoffEnabled      *bool           `json:"handoff_enabled"`
	HandoffAfterTurns   *int            `json:"handoff_after_turns"`
	HandoffOnKeywords   []string        `json:"handoff_on_keywords"`
	IsActive            *bool           `json:"is_active"`
	IsDefault           *bool           `json:"is_default"`
	IsConfigured        *bool           `json:"is_configured"`
	Metadata            json.RawMessage `json:"metadata"`
}

type UpdateAgentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type DeleteAgentRequest struct {
	AgentID string `query:"agent_id" validate:"required,uuid"`
}

type DeleteAgentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// GetAgentRequest re-uses common request
type GetAgentRequest struct {
	AgentID string `query:"agent_id" validate:"required,uuid"`
}

type GetAgentResponse struct {
	Code    int            `json:"code"`
	Message string         `json:"message"`
	Agent   *AgentResponse `json:"agent"`
}

// ============================================================================
// KNOWLEDGE SOURCES (agents microservice)
// ============================================================================

type GetKnowledgeSourcesRequest struct {
	shared.PageRequest
	Status   string `query:"status"`
	Type     string `query:"type"`
	IsActive string `query:"is_active"`
}

type KnowledgeSourceResponse struct {
	ID                   string          `json:"id"`
	OrganizationID       string          `json:"organization_id"`
	Name                 string          `json:"name"`
	Description          string          `json:"description"`
	Type                 string          `json:"type"`
	Language             string          `json:"language"`
	RawContent           string          `json:"raw_content"`
	SourceURL            string          `json:"source_url"`
	StoragePath          string          `json:"storage_path"`
	FileMimeType         string          `json:"file_mime_type"`
	FileSizeBytes        int64           `json:"file_size_bytes"`
	ProcessedAt          *string         `json:"processed_at"`
	Summary              string          `json:"summary"`
	KeyDetails           json.RawMessage `json:"key_details"`
	TokenEstimate        int             `json:"token_estimate"`
	EmbeddingModel       string          `json:"embedding_model"`
	VectorIndexID        string          `json:"vector_index_id"`
	Status               string          `json:"status"`
	IsActive             bool            `json:"is_active"`
	RefreshIntervalHours *int            `json:"refresh_interval_hours"`
	LastRefreshAt        *string         `json:"last_refresh_at"`
	Metadata             json.RawMessage `json:"metadata"`
	CreatedAt            string          `json:"created_at"`
	UpdatedAt            string          `json:"updated_at"`
}

type GetKnowledgeSourcesResponse struct {
	Code       int                        `json:"code"`
	Message    string                     `json:"message"`
	Sources    []*KnowledgeSourceResponse `json:"sources"`
	Pagination shared.PageResponse        `json:"pagination"`
}

type GetKnowledgeSourceRequest struct {
	SourceID string `query:"source_id" validate:"required,uuid"`
}

type GetKnowledgeSourceResponse struct {
	Code    int                      `json:"code"`
	Message string                   `json:"message"`
	Source  *KnowledgeSourceResponse `json:"source"`
}

type CreateKnowledgeSourceRequest struct {
	OrganizationID       string          `json:"organization_id" validate:"required,uuid"`
	Name                 string          `json:"name" validate:"required"`
	Description          string          `json:"description"`
	Type                 string          `json:"type" validate:"required,oneof=text url file faq manual database api_endpoint"`
	Language             string          `json:"language"`
	RawContent           string          `json:"raw_content"`
	SourceURL            string          `json:"source_url"`
	StoragePath          string          `json:"storage_path"`
	FileMimeType         string          `json:"file_mime_type"`
	FileSizeBytes        int64           `json:"file_size_bytes"`
	RefreshIntervalHours *int            `json:"refresh_interval_hours"`
	Metadata             json.RawMessage `json:"metadata"`
}

type CreateKnowledgeSourceResponse struct {
	Code     int    `json:"code"`
	Message  string `json:"message"`
	SourceID string `json:"source_id"`
}

type UpdateKnowledgeSourceRequest struct {
	SourceID             string          `json:"source_id" validate:"required,uuid"`
	Name                 string          `json:"name"`
	Description          string          `json:"description"`
	Type                 string          `json:"type"`
	Language             string          `json:"language"`
	RawContent           string          `json:"raw_content"`
	SourceURL            string          `json:"source_url"`
	StoragePath          string          `json:"storage_path"`
	RefreshIntervalHours *int            `json:"refresh_interval_hours"`
	IsActive             *bool           `json:"is_active"`
	Metadata             json.RawMessage `json:"metadata"`
}

type UpdateKnowledgeSourceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type DeleteKnowledgeSourceRequest struct {
	SourceID string `query:"source_id" validate:"required,uuid"`
}

type DeleteKnowledgeSourceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// ============================================================================
// CONVERSATION FLOWS (agents microservice)
// ============================================================================

type GetConversationFlowsRequest struct {
	shared.PageRequest
	AgentID  string `query:"agent_id"`
	IsActive string `query:"is_active"`
}

type ConversationFlowResponse struct {
	ID              string          `json:"id"`
	OrganizationID  string          `json:"organization_id"`
	AgentID         *string         `json:"agent_id"`
	Name            string          `json:"name"`
	Description     string          `json:"description"`
	TriggerIntent   string          `json:"trigger_intent"`
	TriggerKeywords []string        `json:"trigger_keywords"`
	TriggerChannels []string        `json:"trigger_channels"`
	Steps           json.RawMessage `json:"steps"`
	IsActive        bool            `json:"is_active"`
	Priority        int             `json:"priority"`
	ExecutionCount  int64           `json:"execution_count"`
	LastExecutedAt  *string         `json:"last_executed_at"`
	CreatedAt       string          `json:"created_at"`
	UpdatedAt       string          `json:"updated_at"`
}

type GetConversationFlowsResponse struct {
	Code       int                         `json:"code"`
	Message    string                      `json:"message"`
	Flows      []*ConversationFlowResponse `json:"flows"`
	Pagination shared.PageResponse         `json:"pagination"`
}

type GetConversationFlowRequest struct {
	FlowID string `query:"flow_id" validate:"required,uuid"`
}

type GetConversationFlowResponse struct {
	Code    int                       `json:"code"`
	Message string                    `json:"message"`
	Flow    *ConversationFlowResponse `json:"flow"`
}

type CreateConversationFlowRequest struct {
	OrganizationID  string          `json:"organization_id" validate:"required,uuid"`
	AgentID         *string         `json:"agent_id"`
	Name            string          `json:"name" validate:"required"`
	Description     string          `json:"description"`
	TriggerIntent   string          `json:"trigger_intent" validate:"required"`
	TriggerKeywords []string        `json:"trigger_keywords"`
	TriggerChannels []string        `json:"trigger_channels"`
	Steps           json.RawMessage `json:"steps"`
	IsActive        bool            `json:"is_active"`
	Priority        int             `json:"priority"`
}

type CreateConversationFlowResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	FlowID  string `json:"flow_id"`
}

type UpdateConversationFlowRequest struct {
	FlowID          string          `json:"flow_id" validate:"required,uuid"`
	Name            string          `json:"name"`
	Description     string          `json:"description"`
	AgentID         *string         `json:"agent_id"`
	TriggerIntent   string          `json:"trigger_intent"`
	TriggerKeywords []string        `json:"trigger_keywords"`
	TriggerChannels []string        `json:"trigger_channels"`
	Steps           json.RawMessage `json:"steps"`
	IsActive        *bool           `json:"is_active"`
	Priority        *int            `json:"priority"`
}

type UpdateConversationFlowResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type DeleteConversationFlowRequest struct {
	FlowID string `query:"flow_id" validate:"required,uuid"`
}

type DeleteConversationFlowResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// ============================================================================
// FALLBACK RULES (agents microservice)
// ============================================================================

type GetFallbackRulesRequest struct {
	shared.PageRequest
	AgentID  string `query:"agent_id"`
	IsActive string `query:"is_active"`
}

type FallbackRuleResponse struct {
	ID              string   `json:"id"`
	OrganizationID  string   `json:"organization_id"`
	AgentID         *string  `json:"agent_id"`
	Condition       string   `json:"condition"`
	Threshold       *float64 `json:"threshold"`
	Action          string   `json:"action"`
	TemplateMessage string   `json:"template_message"`
	NotifyStaff     bool     `json:"notify_staff"`
	TransferAgentID *string  `json:"transfer_agent_id"`
	IsActive        bool     `json:"is_active"`
	Priority        int      `json:"priority"`
	CreatedAt       string   `json:"created_at"`
	UpdatedAt       string   `json:"updated_at"`
}

type GetFallbackRulesResponse struct {
	Code       int                     `json:"code"`
	Message    string                  `json:"message"`
	Rules      []*FallbackRuleResponse `json:"rules"`
	Pagination shared.PageResponse     `json:"pagination"`
}

type GetFallbackRuleRequest struct {
	RuleID string `query:"rule_id" validate:"required,uuid"`
}

type GetFallbackRuleResponse struct {
	Code    int                   `json:"code"`
	Message string                `json:"message"`
	Rule    *FallbackRuleResponse `json:"rule"`
}

type CreateFallbackRuleRequest struct {
	OrganizationID  string   `json:"organization_id" validate:"required,uuid"`
	AgentID         *string  `json:"agent_id"`
	Condition       string   `json:"condition" validate:"required,oneof=low_confidence unknown_intent multiple_intents error timeout max_turns_exceeded blocked_content"`
	Threshold       *float64 `json:"threshold"`
	Action          string   `json:"action" validate:"required,oneof=escalate use_template request_clarification end_conversation retry transfer_to_agent"`
	TemplateMessage string   `json:"template_message"`
	NotifyStaff     bool     `json:"notify_staff"`
	TransferAgentID *string  `json:"transfer_agent_id"`
	IsActive        bool     `json:"is_active"`
	Priority        int      `json:"priority"`
}

type CreateFallbackRuleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	RuleID  string `json:"rule_id"`
}

type UpdateFallbackRuleRequest struct {
	RuleID          string   `json:"rule_id" validate:"required,uuid"`
	AgentID         *string  `json:"agent_id"`
	Condition       string   `json:"condition"`
	Threshold       *float64 `json:"threshold"`
	Action          string   `json:"action"`
	TemplateMessage string   `json:"template_message"`
	NotifyStaff     *bool    `json:"notify_staff"`
	TransferAgentID *string  `json:"transfer_agent_id"`
	IsActive        *bool    `json:"is_active"`
	Priority        *int     `json:"priority"`
}

type UpdateFallbackRuleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type DeleteFallbackRuleRequest struct {
	RuleID string `query:"rule_id" validate:"required,uuid"`
}

type DeleteFallbackRuleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// ============================================================================
// RESPONSE TEMPLATES (agents microservice)
// ============================================================================

type GetResponseTemplatesRequest struct {
	shared.PageRequest
	AgentID  string `query:"agent_id"`
	Intent   string `query:"intent"`
	Language string `query:"language"`
	IsActive string `query:"is_active"`
}

type ResponseTemplateResponse struct {
	ID             string          `json:"id"`
	OrganizationID string          `json:"organization_id"`
	AgentID        *string         `json:"agent_id"`
	Intent         string          `json:"intent"`
	Language       string          `json:"language"`
	Template       string          `json:"template"`
	Variables      json.RawMessage `json:"variables"`
	IsActive       bool            `json:"is_active"`
	Priority       int             `json:"priority"`
	UseCount       int64           `json:"use_count"`
	CreatedAt      string          `json:"created_at"`
	UpdatedAt      string          `json:"updated_at"`
}

type GetResponseTemplatesResponse struct {
	Code       int                         `json:"code"`
	Message    string                      `json:"message"`
	Templates  []*ResponseTemplateResponse `json:"templates"`
	Pagination shared.PageResponse         `json:"pagination"`
}

type CreateResponseTemplateRequest struct {
	OrganizationID string          `json:"organization_id" validate:"required,uuid"`
	AgentID        *string         `json:"agent_id"`
	Intent         string          `json:"intent" validate:"required"`
	Language       string          `json:"language"`
	Template       string          `json:"template" validate:"required"`
	Variables      json.RawMessage `json:"variables"`
	IsActive       bool            `json:"is_active"`
	Priority       int             `json:"priority"`
}

type CreateResponseTemplateResponse struct {
	Code       int    `json:"code"`
	Message    string `json:"message"`
	TemplateID string `json:"template_id"`
}

type UpdateResponseTemplateRequest struct {
	TemplateID string          `json:"template_id" validate:"required,uuid"`
	AgentID    *string         `json:"agent_id"`
	Intent     string          `json:"intent"`
	Language   string          `json:"language"`
	Template   string          `json:"template"`
	Variables  json.RawMessage `json:"variables"`
	IsActive   *bool           `json:"is_active"`
	Priority   *int            `json:"priority"`
}

type UpdateResponseTemplateResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type DeleteResponseTemplateRequest struct {
	TemplateID string `query:"template_id" validate:"required,uuid"`
}

type DeleteResponseTemplateResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// ============================================================================
// CHANNEL ROUTING (agents microservice)
// ============================================================================

type GetChannelRoutingRequest struct {
	shared.PageRequest
	AgentID  string `query:"agent_id"`
	Channel  string `query:"channel"`
	IsActive string `query:"is_active"`
}

type ChannelRoutingResponse struct {
	ID             string  `json:"id"`
	OrganizationID string  `json:"organization_id"`
	AgentID        string  `json:"agent_id"`
	Channel        string  `json:"channel"`
	IntegrationID  *string `json:"integration_id"`
	ChannelID      *string `json:"channel_id"`
	Priority       int     `json:"priority"`
	IsActive       bool    `json:"is_active"`
	CreatedAt      string  `json:"created_at"`
	UpdatedAt      string  `json:"updated_at"`
}

type GetChannelRoutingResponse struct {
	Code       int                       `json:"code"`
	Message    string                    `json:"message"`
	Routings   []*ChannelRoutingResponse `json:"routings"`
	Pagination shared.PageResponse       `json:"pagination"`
}

type CreateChannelRoutingRequest struct {
	OrganizationID string  `json:"organization_id" validate:"required,uuid"`
	AgentID        string  `json:"agent_id" validate:"required,uuid"`
	Channel        string  `json:"channel" validate:"required"`
	IntegrationID  *string `json:"integration_id"`
	ChannelID      *string `json:"channel_id"`
	Priority       int     `json:"priority"`
	IsActive       bool    `json:"is_active"`
}

type CreateChannelRoutingResponse struct {
	Code      int    `json:"code"`
	Message   string `json:"message"`
	RoutingID string `json:"routing_id"`
}

type UpdateChannelRoutingRequest struct {
	RoutingID     string  `json:"routing_id" validate:"required,uuid"`
	AgentID       *string `json:"agent_id"`
	Channel       string  `json:"channel"`
	IntegrationID *string `json:"integration_id"`
	ChannelID     *string `json:"channel_id"`
	Priority      *int    `json:"priority"`
	IsActive      *bool   `json:"is_active"`
}

type UpdateChannelRoutingResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type DeleteChannelRoutingRequest struct {
	RoutingID string `query:"routing_id" validate:"required,uuid"`
}

type DeleteChannelRoutingResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// ============================================================================
// PERFORMANCE METRICS (agents microservice)
// ============================================================================

type GetAgentMetricsRequest struct {
	shared.PageRequest
	AgentID   string `query:"agent_id"`
	StartDate string `query:"start_date"`
	EndDate   string `json:"end_date"`
}

type AgentMetricsResponse struct {
	ID                     string   `json:"id"`
	OrganizationID         string   `json:"organization_id"`
	AgentID                string   `json:"agent_id"`
	MetricDate             string   `json:"metric_date"`
	ConversationsTotal     int      `json:"conversations_total"`
	ConversationsResolved  int      `json:"conversations_resolved"`
	ConversationsEscalated int      `json:"conversations_escalated"`
	ConversationsConverted int      `json:"conversations_converted"`
	MessagesSent           int      `json:"messages_sent"`
	MessagesReceived       int      `json:"messages_received"`
	AvgTurnsToResolve      *float64 `json:"avg_turns_to_resolve"`
	AvgResponseLatencyMs   *int     `json:"avg_response_latency_ms"`
	AvgConfidenceScore     *float64 `json:"avg_confidence_score"`
	TokensConsumed         int      `json:"tokens_consumed"`
	RevenueAttributed      float64  `json:"revenue_attributed"`
	CreatedAt              string   `json:"created_at"`
}

type GetAgentMetricsResponse struct {
	Code    int                     `json:"code"`
	Message string                  `json:"message"`
	Metrics []*AgentMetricsResponse `json:"metrics"`
	Total   int                     `json:"total"`
}
