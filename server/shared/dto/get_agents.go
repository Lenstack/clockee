package dto

import (
	"encoding/json"

	"encore.app/server/shared"
)

// ============================================================================
// AGENTS (agents microservice - authoritative config store)
// ============================================================================

type GetAgentsRequest struct {
	shared.PageRequest
	Platform string `query:"platform"`
	Type     string `query:"type"`
	IsActive string `query:"is_active"`
	Status   string `query:"status"`
}

type AgentResponse struct {
	ID                  string          `json:"id"`
	OrganizationID      string          `json:"organization_id"`
	Name                string          `json:"name"`
	Description         string          `json:"description"`
	Type                string          `json:"type"`
	Status              string          `json:"status"`
	Platform            string          `json:"platform"`
	Provider            string          `json:"provider"`
	ModelName           string          `json:"model_name"`
	APIKeyHint          string          `json:"api_key_hint"`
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
	Version             int             `json:"version"`
	Metadata            json.RawMessage `json:"metadata"`
	CreatedAt           string          `json:"created_at"`
	UpdatedAt           string          `json:"updated_at"`
}

type GetAgentsResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Agents     []*AgentResponse    `json:"agents"`
	Pagination shared.PageResponse `json:"pagination"`
}
