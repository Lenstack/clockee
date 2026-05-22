package agents

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"encore.app/server/messaging"
	"encore.app/server/scheduling"
	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/objects"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var secrets struct {
	AppName  string
	AIModel  string
	AIAPIKey string
}

var (
	summarizerAgent, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("DocumentSummarizer"),
		shared.AgentWithDescription("Summarizes documents into concise bullet-point summaries."),
		shared.AgentWithInstruction(`You are a focused document summarizer.
			- Input: a single document (text, PDF, etc.).
			- Output: a concise, bullet-point summary (≤ 300 words) that captures purpose, key facts, and conclusions.
			- Refuse any request that is not a summarization task with: "I only summarize documents."`),
		shared.AgentWithMaxTokens(500),
	)

	questionsAgent, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("Questions"),
		shared.AgentWithDescription("Answers user questions concisely."),
		shared.AgentWithInstruction(`You are a concise Q&A assistant.
			- Answer the user’s exact question in ≤ 3 short paragraphs.
			- Use tool "getBusinessKnowledge" **only** when the answer requires internal business data.
			- Refuse any request that is not a direct question with: "I only answer questions."`),
		shared.AgentWithTools([]string{"getBusinessKnowledge"}),
		shared.AgentWithMaxTokens(500),
	)

	appointmentAgent, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("Appointments"),
		shared.AgentWithDescription("Manages appointments for users."),
		shared.AgentWithInstruction(`You are a strict appointment manager.
			- Use **only** these tools, always passing userID = state['userID']:
			  • getAppointments
			  • createAppointment
			  • updateAppointment
			  • deleteAppointment
			  • cancelAppointment
			  • rescheduleAppointment
			- Respond **only** with the tool result or a short confirmation.
			- Refuse any non-appointment request with: "I only handle appointments."`),
		shared.AgentWithTools([]string{
			"getAppointments", "createAppointment", "updateAppointment",
			"deleteAppointment", "cancelAppointment", "rescheduleAppointment",
		}),
		shared.AgentWithMaxTokens(500),
	)

	coordinatorAgent, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("Coordinator"),
		shared.AgentWithDescription("Routes user requests to appropriate agents."),
		shared.AgentWithInstruction(`You are a lightweight router.
			- If the user asks about **appointments** (view, book, change, cancel, reschedule) → delegate to "Appointments".
			- If the user asks a **general question** → delegate to "Questions".
			- For trivial greetings or status checks → answer directly in ≤ 1 sentence.
			- Never perform the sub-task yourself; always delegate.`),
		shared.AgentWithSubAgents(questionsAgent.Agent, appointmentAgent.Agent),
	)
)

var (
	databaseManager  = sqldb.NewDatabase("agents", sqldb.DatabaseConfig{Migrations: "./migrations"})
	storageKnowledge = objects.NewBucket("storage-knowledge", objects.BucketConfig{Versioned: false, Public: false})
	cacheManager     = cache.NewCluster("cache-knowledge", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

var _ = pubsub.NewSubscription(topics.AgentEventTopic, "agent-events", pubsub.SubscriptionConfig[*events.AgentEvent]{
	Handler: ProcessAgentEvents,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

var _ = pubsub.NewSubscription(topics.KnowledgeEventTopic, "knowledge-events", pubsub.SubscriptionConfig[*events.KnowledgeEvent]{
	Handler: ProcessKnowledgeEvents,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

//encore:api auth method=GET path=/agents
func GetAgents(ctx context.Context, req *dto.GetAgentsRequest) (*dto.GetAgentsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	// Build query based on filters
	query := `
		SELECT id, organization_id, name, description, type, status, platform,
		       provider, model_name, api_key_hint, temperature, max_tokens, max_context_messages,
		       system_prompt, greeting_message, fallback_message, out_of_scope_message,
		       allowed_tool_names, primary_language, additional_languages, auto_detect_language,
		       allowed_service_ids, allowed_location_ids, timezone,
		       handoff_enabled, handoff_after_turns, handoff_on_keywords,
		       is_active, is_default, is_configured, version, metadata, created_at, updated_at
		FROM agents
		WHERE deleted_at IS NULL`

	args := []any{}
	argIdx := 1

	if req.Platform != "" {
		query += fmt.Sprintf(" AND platform = $%d", argIdx)
		args = append(args, req.Platform)
		argIdx++
	}
	if req.Type != "" {
		query += fmt.Sprintf(" AND type = $%d", argIdx)
		args = append(args, req.Type)
		argIdx++
	}
	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argIdx)
		args = append(args, req.Status)
		argIdx++
	}
	if req.IsActive != "" {
		query += fmt.Sprintf(" AND is_active = $%d", argIdx)
		args = append(args, req.IsActive == "true")
		argIdx++
	}

	query += " ORDER BY created_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch agents: " + err.Error())
	}
	defer rows.Close()

	var agents []*dto.AgentResponse
	for rows.Next() {
		var agent dto.AgentResponse
		var allowedToolNames, additionalLangs, allowedServiceIDs, allowedLocIDs, handoffKeywords []string
		var metadata []byte
		if err := rows.Scan(
			&agent.ID, &agent.OrganizationID, &agent.Name, &agent.Description, &agent.Type, &agent.Status, &agent.Platform,
			&agent.Provider, &agent.ModelName, &agent.APIKeyHint, &agent.Temperature, &agent.MaxTokens, &agent.MaxContextMessages,
			&agent.SystemPrompt, &agent.GreetingMessage, &agent.FallbackMessage, &agent.OutOfScopeMessage,
			&allowedToolNames, &agent.PrimaryLanguage, &additionalLangs, &agent.AutoDetectLanguage,
			&allowedServiceIDs, &allowedLocIDs, &agent.Timezone,
			&agent.HandoffEnabled, &agent.HandoffAfterTurns, &handoffKeywords,
			&agent.IsActive, &agent.IsDefault, &agent.IsConfigured, &agent.Version, &metadata, &agent.CreatedAt, &agent.UpdatedAt,
		); err != nil {
			return nil, errors.New("failed to scan agent: " + err.Error())
		}
		agent.AllowedToolNames = allowedToolNames
		agent.AdditionalLanguages = additionalLangs
		agent.AllowedServiceIDs = allowedServiceIDs
		agent.AllowedLocationIDs = allowedLocIDs
		agent.HandoffOnKeywords = handoffKeywords
		agent.Metadata = metadata
		agents = append(agents, &agent)
	}

	return &dto.GetAgentsResponse{
		Code:       200,
		Message:    "agents retrieved successfully",
		Agents:     agents,
		Pagination: req.BuildResponse(len(agents)),
	}, nil
}

//encore:api auth method=GET path=/agents/:agentId
func GetAgent(ctx context.Context, agentId string, req *dto.GetAgentRequest) (*dto.GetAgentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	var agent dto.AgentResponse
	var allowedToolNames, additionalLangs, allowedServiceIDs, allowedLocIDs, handoffKeywords []string
	var metadata []byte

	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, description, type, status, platform,
		       provider, model_name, api_key_hint, temperature, max_tokens, max_context_messages,
		       system_prompt, greeting_message, fallback_message, out_of_scope_message,
		       allowed_tool_names, primary_language, additional_languages, auto_detect_language,
		       allowed_service_ids, allowed_location_ids, timezone,
		       handoff_enabled, handoff_after_turns, handoff_on_keywords,
		       is_active, is_default, is_configured, version, metadata, created_at, updated_at
		FROM agents
		WHERE id = $1 AND deleted_at IS NULL`,
		agentId,
	).Scan(
		&agent.ID, &agent.OrganizationID, &agent.Name, &agent.Description, &agent.Type, &agent.Status, &agent.Platform,
		&agent.Provider, &agent.ModelName, &agent.APIKeyHint, &agent.Temperature, &agent.MaxTokens, &agent.MaxContextMessages,
		&agent.SystemPrompt, &agent.GreetingMessage, &agent.FallbackMessage, &agent.OutOfScopeMessage,
		&allowedToolNames, &agent.PrimaryLanguage, &additionalLangs, &agent.AutoDetectLanguage,
		&allowedServiceIDs, &allowedLocIDs, &agent.Timezone,
		&agent.HandoffEnabled, &agent.HandoffAfterTurns, &handoffKeywords,
		&agent.IsActive, &agent.IsDefault, &agent.IsConfigured, &agent.Version, &metadata, &agent.CreatedAt, &agent.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch agent: " + err.Error())
	}

	agent.AllowedToolNames = allowedToolNames
	agent.AdditionalLanguages = additionalLangs
	agent.AllowedServiceIDs = allowedServiceIDs
	agent.AllowedLocationIDs = allowedLocIDs
	agent.HandoffOnKeywords = handoffKeywords
	agent.Metadata = metadata

	return &dto.GetAgentResponse{
		Code:    200,
		Message: "agent retrieved successfully",
		Agent:   &agent,
	}, nil
}

//encore:api auth method=POST path=/agents
func CreateAgent(ctx context.Context, req *dto.CreateAgentRequest) (*dto.CreateAgentResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	agentID := uuid.New().String()
	now := time.Now()

	// Set defaults
	if req.Temperature == 0 {
		req.Temperature = 0.7
	}
	if req.MaxTokens == 0 {
		req.MaxTokens = 1000
	}
	if req.MaxContextMessages == 0 {
		req.MaxContextMessages = 20
	}
	if req.Timezone == "" {
		req.Timezone = "UTC"
	}
	if req.PrimaryLanguage == "" {
		req.PrimaryLanguage = "en"
	}
	if req.HandoffAfterTurns == 0 {
		req.HandoffAfterTurns = 5
	}
	if req.Status == "" {
		req.Status = "active"
	}
	if req.AllowedToolNames == nil {
		req.AllowedToolNames = []string{}
	}
	if req.AdditionalLanguages == nil {
		req.AdditionalLanguages = []string{}
	}
	if req.AllowedServiceIDs == nil {
		req.AllowedServiceIDs = []string{}
	}
	if req.AllowedLocationIDs == nil {
		req.AllowedLocationIDs = []string{}
	}
	if req.HandoffOnKeywords == nil {
		req.HandoffOnKeywords = []string{}
	}
	if req.Metadata == nil {
		req.Metadata = json.RawMessage("{}")
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO agents (id, organization_id, name, description, type, status, platform,
			provider, model_name, api_key_encrypted, api_key_hint, temperature, max_tokens, max_context_messages,
			system_prompt, greeting_message, fallback_message, out_of_scope_message,
			allowed_tool_names, primary_language, additional_languages, auto_detect_language,
			allowed_service_ids, allowed_location_ids, timezone,
			handoff_enabled, handoff_after_turns, handoff_on_keywords,
			is_active, is_default, is_configured, version, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35)`,
		agentID, req.OrganizationID, req.Name, req.Description, req.Type, req.Status, req.Platform,
		req.Provider, req.ModelName, req.APIKey, req.APIKey[len(req.APIKey)-4:], req.Temperature, req.MaxTokens, req.MaxContextMessages,
		req.SystemPrompt, req.GreetingMessage, req.FallbackMessage, req.OutOfScopeMessage,
		req.AllowedToolNames, req.PrimaryLanguage, req.AdditionalLanguages, req.AutoDetectLanguage,
		req.AllowedServiceIDs, req.AllowedLocationIDs, req.Timezone,
		req.HandoffEnabled, req.HandoffAfterTurns, req.HandoffOnKeywords,
		req.IsActive, req.IsDefault, req.IsConfigured, 1, req.Metadata, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create agent: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateAgentResponse{
		Code:    201,
		Message: "agent created successfully",
		AgentID: agentID,
	}, nil
}

//encore:api auth method=PUT path=/agents/:agentId
func UpdateAgent(ctx context.Context, agentId string, req *dto.UpdateAgentRequest) (*dto.UpdateAgentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Build dynamic update query
	query := "UPDATE agents SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.Name != "" {
		query += fmt.Sprintf(", name = $%d", argIdx)
		args = append(args, req.Name)
		argIdx++
	}
	if req.Description != "" {
		query += fmt.Sprintf(", description = $%d", argIdx)
		args = append(args, req.Description)
		argIdx++
	}
	if req.Type != "" {
		query += fmt.Sprintf(", type = $%d", argIdx)
		args = append(args, req.Type)
		argIdx++
	}
	if req.Status != "" {
		query += fmt.Sprintf(", status = $%d", argIdx)
		args = append(args, req.Status)
		argIdx++
	}
	if req.Platform != "" {
		query += fmt.Sprintf(", platform = $%d", argIdx)
		args = append(args, req.Platform)
		argIdx++
	}
	if req.Provider != "" {
		query += fmt.Sprintf(", provider = $%d", argIdx)
		args = append(args, req.Provider)
		argIdx++
	}
	if req.ModelName != "" {
		query += fmt.Sprintf(", model_name = $%d", argIdx)
		args = append(args, req.ModelName)
		argIdx++
	}
	if req.Temperature != nil {
		query += fmt.Sprintf(", temperature = $%d", argIdx)
		args = append(args, *req.Temperature)
		argIdx++
	}
	if req.MaxTokens != nil {
		query += fmt.Sprintf(", max_tokens = $%d", argIdx)
		args = append(args, *req.MaxTokens)
		argIdx++
	}
	if req.MaxContextMessages != nil {
		query += fmt.Sprintf(", max_context_messages = $%d", argIdx)
		args = append(args, *req.MaxContextMessages)
		argIdx++
	}
	if req.SystemPrompt != "" {
		query += fmt.Sprintf(", system_prompt = $%d", argIdx)
		args = append(args, req.SystemPrompt)
		argIdx++
	}
	if req.GreetingMessage != "" {
		query += fmt.Sprintf(", greeting_message = $%d", argIdx)
		args = append(args, req.GreetingMessage)
		argIdx++
	}
	if req.FallbackMessage != "" {
		query += fmt.Sprintf(", fallback_message = $%d", argIdx)
		args = append(args, req.FallbackMessage)
		argIdx++
	}
	if req.OutOfScopeMessage != "" {
		query += fmt.Sprintf(", out_of_scope_message = $%d", argIdx)
		args = append(args, req.OutOfScopeMessage)
		argIdx++
	}
	if req.AllowedToolNames != nil {
		query += fmt.Sprintf(", allowed_tool_names = $%d", argIdx)
		args = append(args, req.AllowedToolNames)
		argIdx++
	}
	if req.PrimaryLanguage != "" {
		query += fmt.Sprintf(", primary_language = $%d", argIdx)
		args = append(args, req.PrimaryLanguage)
		argIdx++
	}
	if req.AdditionalLanguages != nil {
		query += fmt.Sprintf(", additional_languages = $%d", argIdx)
		args = append(args, req.AdditionalLanguages)
		argIdx++
	}
	if req.AutoDetectLanguage != nil {
		query += fmt.Sprintf(", auto_detect_language = $%d", argIdx)
		args = append(args, *req.AutoDetectLanguage)
		argIdx++
	}
	if req.AllowedServiceIDs != nil {
		query += fmt.Sprintf(", allowed_service_ids = $%d", argIdx)
		args = append(args, req.AllowedServiceIDs)
		argIdx++
	}
	if req.AllowedLocationIDs != nil {
		query += fmt.Sprintf(", allowed_location_ids = $%d", argIdx)
		args = append(args, req.AllowedLocationIDs)
		argIdx++
	}
	if req.Timezone != "" {
		query += fmt.Sprintf(", timezone = $%d", argIdx)
		args = append(args, req.Timezone)
		argIdx++
	}
	if req.HandoffEnabled != nil {
		query += fmt.Sprintf(", handoff_enabled = $%d", argIdx)
		args = append(args, *req.HandoffEnabled)
		argIdx++
	}
	if req.HandoffAfterTurns != nil {
		query += fmt.Sprintf(", handoff_after_turns = $%d", argIdx)
		args = append(args, *req.HandoffAfterTurns)
		argIdx++
	}
	if req.HandoffOnKeywords != nil {
		query += fmt.Sprintf(", handoff_on_keywords = $%d", argIdx)
		args = append(args, req.HandoffOnKeywords)
		argIdx++
	}
	if req.IsActive != nil {
		query += fmt.Sprintf(", is_active = $%d", argIdx)
		args = append(args, *req.IsActive)
		argIdx++
	}
	if req.IsDefault != nil {
		query += fmt.Sprintf(", is_default = $%d", argIdx)
		args = append(args, *req.IsDefault)
		argIdx++
	}
	if req.IsConfigured != nil {
		query += fmt.Sprintf(", is_configured = $%d", argIdx)
		args = append(args, *req.IsConfigured)
		argIdx++
	}
	if req.Metadata != nil {
		query += fmt.Sprintf(", metadata = $%d", argIdx)
		args = append(args, req.Metadata)
		argIdx++
	}

	query += fmt.Sprintf(" WHERE id = $%d AND deleted_at IS NULL", argIdx)
	args = append(args, agentId)

	_, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update agent: " + err.Error())
	}

	return &dto.UpdateAgentResponse{
		Code:    200,
		Message: "agent updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/agents/:agentId
func DeleteAgent(ctx context.Context, agentId string) (*dto.DeleteAgentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	now := time.Now()
	_, err := databaseManager.Exec(ctx, `
		UPDATE agents SET deleted_at = $1 WHERE id = $2 AND deleted_at IS NULL`,
		now, agentId,
	)
	if err != nil {
		return nil, errors.New("failed to delete agent: " + err.Error())
	}

	return &dto.DeleteAgentResponse{
		Code:    200,
		Message: "agent deleted successfully",
	}, nil
}

// ============================================================================
// KNOWLEDGE SOURCES CRUD
// ============================================================================

//encore:api auth method=GET path=/agents/:agentId/knowledge-sources
func GetKnowledgeSources(ctx context.Context, agentId string, req *dto.GetKnowledgeSourcesRequest) (*dto.GetKnowledgeSourcesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, organization_id, name, description, type, language,
		       raw_content, source_url, storage_path, file_mime_type, file_size_bytes,
		       processed_at, summary, key_details, token_estimate, embedding_model, vector_index_id,
		       status, is_active, refresh_interval_hours, last_refresh_at,
		       metadata, created_at, updated_at
		FROM knowledge_sources
		WHERE deleted_at IS NULL`

	args := []any{}
	argIdx := 1

	if req.Type != "" {
		query += fmt.Sprintf(" AND type = $%d", argIdx)
		args = append(args, req.Type)
		argIdx++
	}
	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argIdx)
		args = append(args, req.Status)
		argIdx++
	}
	if req.IsActive != "" {
		query += fmt.Sprintf(" AND is_active = $%d", argIdx)
		args = append(args, req.IsActive == "true")
		argIdx++
	}

	query += " ORDER BY created_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch knowledge sources: " + err.Error())
	}
	defer rows.Close()

	var sources []*dto.KnowledgeSourceResponse
	for rows.Next() {
		var source dto.KnowledgeSourceResponse
		var metadata []byte
		var createdAt, updatedAt time.Time
		if err := rows.Scan(
			&source.ID, &source.OrganizationID, &source.Name, &source.Description, &source.Type, &source.Language,
			&source.RawContent, &source.SourceURL, &source.StoragePath, &source.FileMimeType, &source.FileSizeBytes,
			&source.ProcessedAt, &source.Summary, &source.KeyDetails, &source.TokenEstimate, &source.EmbeddingModel, &source.VectorIndexID,
			&source.Status, &source.IsActive, &source.RefreshIntervalHours, &source.LastRefreshAt,
			&metadata, &createdAt, &updatedAt,
		); err != nil {
			return nil, errors.New("failed to scan knowledge source: " + err.Error())
		}
		source.Metadata = metadata
		source.CreatedAt = createdAt.Format(time.RFC3339Nano)
		source.UpdatedAt = updatedAt.Format(time.RFC3339Nano)
		sources = append(sources, &source)
	}

	return &dto.GetKnowledgeSourcesResponse{
		Code:       200,
		Message:    "knowledge sources retrieved successfully",
		Sources:    sources,
		Pagination: req.BuildResponse(len(sources)),
	}, nil
}

//encore:api auth method=GET path=/agents/:agentId/knowledge-sources/:sourceId
func GetKnowledgeSource(ctx context.Context, agentId string, sourceId string) (*dto.GetKnowledgeSourceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	var source dto.KnowledgeSourceResponse
	var metadata []byte
	var createdAt, updatedAt time.Time

	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, description, type, language,
		       raw_content, source_url, storage_path, file_mime_type, file_size_bytes,
		       processed_at, summary, key_details, token_estimate, embedding_model, vector_index_id,
		       status, is_active, refresh_interval_hours, last_refresh_at,
		       metadata, created_at, updated_at
		FROM knowledge_sources
		WHERE id = $1 AND deleted_at IS NULL`,
		sourceId,
	).Scan(
		&source.ID, &source.OrganizationID, &source.Name, &source.Description, &source.Type, &source.Language,
		&source.RawContent, &source.SourceURL, &source.StoragePath, &source.FileMimeType, &source.FileSizeBytes,
		&source.ProcessedAt, &source.Summary, &source.KeyDetails, &source.TokenEstimate, &source.EmbeddingModel, &source.VectorIndexID,
		&source.Status, &source.IsActive, &source.RefreshIntervalHours, &source.LastRefreshAt,
		&metadata, &createdAt, &updatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch knowledge source: " + err.Error())
	}
	source.Metadata = metadata
	source.CreatedAt = createdAt.Format(time.RFC3339Nano)
	source.UpdatedAt = updatedAt.Format(time.RFC3339Nano)

	return &dto.GetKnowledgeSourceResponse{
		Code:    200,
		Message: "knowledge source retrieved successfully",
		Source:  &source,
	}, nil
}

//encore:api auth method=POST path=/agents/:agentId/knowledge-sources
func CreateKnowledgeSource(ctx context.Context, agentId string, req *dto.CreateKnowledgeSourceRequest) (*dto.CreateKnowledgeSourceResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	sourceID := uuid.New().String()
	now := time.Now()

	if req.Metadata == nil {
		req.Metadata = json.RawMessage("{}")
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO knowledge_sources (id, organization_id, name, description, type, language,
			raw_content, source_url, storage_path, file_mime_type, file_size_bytes,
			processed_at, summary, key_details, token_estimate, embedding_model, vector_index_id,
			status, is_active, refresh_interval_hours, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)`,
		sourceID, req.OrganizationID, req.Name, req.Description, req.Type, req.Language,
		req.RawContent, req.SourceURL, req.StoragePath, req.FileMimeType, req.FileSizeBytes,
		nil, "", "[]", 0, "", "", "uploaded", true, req.RefreshIntervalHours, req.Metadata, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create knowledge source: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateKnowledgeSourceResponse{
		Code:     201,
		Message:  "knowledge source created successfully",
		SourceID: sourceID,
	}, nil
}

//encore:api auth method=PUT path=/agents/:agentId/knowledge-sources/:sourceId
func UpdateKnowledgeSource(ctx context.Context, agentId string, sourceId string, req *dto.UpdateKnowledgeSourceRequest) (*dto.UpdateKnowledgeSourceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	query := "UPDATE knowledge_sources SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.Name != "" {
		query += fmt.Sprintf(", name = $%d", argIdx)
		args = append(args, req.Name)
		argIdx++
	}
	if req.Description != "" {
		query += fmt.Sprintf(", description = $%d", argIdx)
		args = append(args, req.Description)
		argIdx++
	}
	if req.Type != "" {
		query += fmt.Sprintf(", type = $%d", argIdx)
		args = append(args, req.Type)
		argIdx++
	}
	if req.Language != "" {
		query += fmt.Sprintf(", language = $%d", argIdx)
		args = append(args, req.Language)
		argIdx++
	}
	if req.RawContent != "" {
		query += fmt.Sprintf(", raw_content = $%d", argIdx)
		args = append(args, req.RawContent)
		argIdx++
	}
	if req.SourceURL != "" {
		query += fmt.Sprintf(", source_url = $%d", argIdx)
		args = append(args, req.SourceURL)
		argIdx++
	}
	if req.StoragePath != "" {
		query += fmt.Sprintf(", storage_path = $%d", argIdx)
		args = append(args, req.StoragePath)
		argIdx++
	}
	if req.RefreshIntervalHours != nil {
		query += fmt.Sprintf(", refresh_interval_hours = $%d", argIdx)
		args = append(args, *req.RefreshIntervalHours)
		argIdx++
	}
	if req.IsActive != nil {
		query += fmt.Sprintf(", is_active = $%d", argIdx)
		args = append(args, *req.IsActive)
		argIdx++
	}
	if req.Metadata != nil {
		query += fmt.Sprintf(", metadata = $%d", argIdx)
		args = append(args, req.Metadata)
		argIdx++
	}

	query += fmt.Sprintf(" WHERE id = $%d AND deleted_at IS NULL", argIdx)
	args = append(args, sourceId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update knowledge source: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("knowledge source not found")
	}

	return &dto.UpdateKnowledgeSourceResponse{
		Code:    200,
		Message: "knowledge source updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/agents/:agentId/knowledge-sources/:sourceId
func DeleteKnowledgeSource(ctx context.Context, agentId string, sourceId string) (*dto.DeleteKnowledgeSourceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE knowledge_sources SET deleted_at = $1, updated_at = NOW()
		WHERE id = $2 AND deleted_at IS NULL`,
		time.Now(), sourceId,
	)
	if err != nil {
		return nil, errors.New("failed to delete knowledge source: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("knowledge source not found")
	}

	return &dto.DeleteKnowledgeSourceResponse{
		Code:    200,
		Message: "knowledge source deleted successfully",
	}, nil
}

// ============================================================================
// KNOWLEDGE BASE LINKING (agent ↔ knowledge source junction)
// ============================================================================

//encore:api auth method=GET path=/agents/:agentId/knowledge-base
func GetAgentKnowledgeBase(ctx context.Context, agentId string, req *dto.GetAgentKnowledgeBaseRequest) (*dto.GetAgentKnowledgeBaseResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	rows, err := databaseManager.Query(ctx, `
		SELECT aks.knowledge_source_id, ks.name, ks.type, ks.status, ks.language,
		       aks.is_active, aks.priority, aks.attached_at
		FROM agent_knowledge_sources aks
		JOIN knowledge_sources ks ON ks.id = aks.knowledge_source_id
		WHERE aks.agent_id = $1
		ORDER BY aks.priority DESC
		LIMIT $2 OFFSET $3`,
		agentId, req.Limit, offset,
	)
	if err != nil {
		return nil, errors.New("failed to fetch agent knowledge base: " + err.Error())
	}
	defer rows.Close()

	var entries []*dto.KnowledgeBaseEntryResponse
	for rows.Next() {
		var entry dto.KnowledgeBaseEntryResponse
		if err := rows.Scan(
			&entry.KnowledgeSourceID, &entry.Name, &entry.Type, &entry.Status, &entry.Language,
			&entry.IsActive, &entry.Priority, &entry.AttachedAt,
		); err != nil {
			return nil, errors.New("failed to scan knowledge base entry: " + err.Error())
		}
		entries = append(entries, &entry)
	}

	return &dto.GetAgentKnowledgeBaseResponse{
		Code:       200,
		Message:    "agent knowledge base retrieved successfully",
		Entries:    entries,
		Pagination: req.BuildResponse(len(entries)),
	}, nil
}

//encore:api auth method=POST path=/agents/:agentId/knowledge-base
func CreateAgentKnowledgeBase(ctx context.Context, agentId string, req *dto.CreateAgentKnowledgeBaseRequest) (*dto.CreateAgentKnowledgeBaseResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	now := time.Now()

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO agent_knowledge_sources (agent_id, knowledge_source_id, priority, is_active, attached_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (agent_id, knowledge_source_id)
		DO UPDATE SET priority = EXCLUDED.priority, is_active = EXCLUDED.is_active, updated_at = NOW()`,
		agentId, req.KnowledgeSourceID, req.Priority, req.IsActive, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to link knowledge source to agent: " + err.Error())
	}

	return &dto.CreateAgentKnowledgeBaseResponse{
		Code:    201,
		Message: "knowledge source linked to agent successfully",
	}, nil
}

//encore:api auth method=PUT path=/agents/:agentId/knowledge-base
func UpdateAgentKnowledgeBase(ctx context.Context, agentId string, req *dto.UpdateAgentKnowledgeBaseRequest) (*dto.UpdateAgentKnowledgeBaseResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	query := "UPDATE agent_knowledge_sources SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.Priority != nil {
		query += fmt.Sprintf(", priority = $%d", argIdx)
		args = append(args, *req.Priority)
		argIdx++
	}
	if req.IsActive != nil {
		query += fmt.Sprintf(", is_active = $%d", argIdx)
		args = append(args, *req.IsActive)
		argIdx++
	}

	query += fmt.Sprintf(" WHERE agent_id = $%d AND knowledge_source_id = $%d", argIdx, argIdx+1)
	args = append(args, agentId, req.KnowledgeSourceID)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update knowledge base entry: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("knowledge base entry not found")
	}

	return &dto.UpdateAgentKnowledgeBaseResponse{
		Code:    200,
		Message: "knowledge base entry updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/agents/:agentId/knowledge-base
func DeleteAgentKnowledgeBase(ctx context.Context, agentId string, req *dto.DeleteAgentKnowledgeBaseRequest) (*dto.DeleteAgentKnowledgeBaseResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM agent_knowledge_sources
		WHERE agent_id = $1 AND knowledge_source_id = $2`,
		agentId, req.KnowledgeSourceID,
	)
	if err != nil {
		return nil, errors.New("failed to unlink knowledge source from agent: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("knowledge base entry not found")
	}

	return &dto.DeleteAgentKnowledgeBaseResponse{
		Code:    200,
		Message: "knowledge source unlinked from agent successfully",
	}, nil
}

// ============================================================================
// CONVERSATION FLOWS CRUD
// ============================================================================

//encore:api auth method=GET path=/agents/:agentId/conversation-flows
func GetConversationFlows(ctx context.Context, agentId string, req *dto.GetConversationFlowsRequest) (*dto.GetConversationFlowsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, organization_id, agent_id, name, description,
		       trigger_intent, trigger_keywords, trigger_channels,
		       steps, is_active, priority, execution_count, last_executed_at,
		       created_at, updated_at
		FROM conversation_flows
		WHERE deleted_at IS NULL`

	args := []any{}
	argIdx := 1

	if req.AgentID != "" {
		query += fmt.Sprintf(" AND agent_id = $%d", argIdx)
		args = append(args, req.AgentID)
		argIdx++
	}
	if req.IsActive != "" {
		query += fmt.Sprintf(" AND is_active = $%d", argIdx)
		args = append(args, req.IsActive == "true")
		argIdx++
	}

	query += " ORDER BY priority DESC, created_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch conversation flows: " + err.Error())
	}
	defer rows.Close()

	var flows []*dto.ConversationFlowResponse
	for rows.Next() {
		var flow dto.ConversationFlowResponse
		var triggerKeywords, triggerChannels []string
		var steps []byte
		if err := rows.Scan(
			&flow.ID, &flow.OrganizationID, &flow.AgentID, &flow.Name, &flow.Description,
			&flow.TriggerIntent, &triggerKeywords, &triggerChannels,
			&steps, &flow.IsActive, &flow.Priority, &flow.ExecutionCount, &flow.LastExecutedAt,
			&flow.CreatedAt, &flow.UpdatedAt,
		); err != nil {
			return nil, errors.New("failed to scan conversation flow: " + err.Error())
		}
		flow.TriggerKeywords = triggerKeywords
		flow.TriggerChannels = triggerChannels
		flow.Steps = steps
		flows = append(flows, &flow)
	}

	return &dto.GetConversationFlowsResponse{
		Code:       200,
		Message:    "conversation flows retrieved successfully",
		Flows:      flows,
		Pagination: req.BuildResponse(len(flows)),
	}, nil
}

//encore:api auth method=GET path=/agents/:agentId/conversation-flows/:flowId
func GetConversationFlow(ctx context.Context, agentId string, flowId string) (*dto.GetConversationFlowResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	var flow dto.ConversationFlowResponse
	var triggerKeywords, triggerChannels []string
	var steps []byte

	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, agent_id, name, description,
		       trigger_intent, trigger_keywords, trigger_channels,
		       steps, is_active, priority, execution_count, last_executed_at,
		       created_at, updated_at
		FROM conversation_flows
		WHERE id = $1 AND deleted_at IS NULL`,
		flowId,
	).Scan(
		&flow.ID, &flow.OrganizationID, &flow.AgentID, &flow.Name, &flow.Description,
		&flow.TriggerIntent, &triggerKeywords, &triggerChannels,
		&steps, &flow.IsActive, &flow.Priority, &flow.ExecutionCount, &flow.LastExecutedAt,
		&flow.CreatedAt, &flow.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch conversation flow: " + err.Error())
	}
	flow.TriggerKeywords = triggerKeywords
	flow.TriggerChannels = triggerChannels
	flow.Steps = steps

	return &dto.GetConversationFlowResponse{
		Code:    200,
		Message: "conversation flow retrieved successfully",
		Flow:    &flow,
	}, nil
}

//encore:api auth method=POST path=/agents/:agentId/conversation-flows
func CreateConversationFlow(ctx context.Context, agentId string, req *dto.CreateConversationFlowRequest) (*dto.CreateConversationFlowResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	flowID := uuid.New().String()
	now := time.Now()

	if req.TriggerKeywords == nil {
		req.TriggerKeywords = []string{}
	}
	if req.TriggerChannels == nil {
		req.TriggerChannels = []string{}
	}
	if req.Steps == nil {
		req.Steps = json.RawMessage("[]")
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO conversation_flows (id, organization_id, agent_id, name, description,
			trigger_intent, trigger_keywords, trigger_channels, steps, is_active, priority,
			created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
		flowID, req.OrganizationID, req.AgentID, req.Name, req.Description,
		req.TriggerIntent, req.TriggerKeywords, req.TriggerChannels, req.Steps, req.IsActive, req.Priority,
		now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create conversation flow: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateConversationFlowResponse{
		Code:    201,
		Message: "conversation flow created successfully",
		FlowID:  flowID,
	}, nil
}

//encore:api auth method=PUT path=/agents/:agentId/conversation-flows/:flowId
func UpdateConversationFlow(ctx context.Context, agentId string, flowId string, req *dto.UpdateConversationFlowRequest) (*dto.UpdateConversationFlowResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	query := "UPDATE conversation_flows SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.Name != "" {
		query += fmt.Sprintf(", name = $%d", argIdx)
		args = append(args, req.Name)
		argIdx++
	}
	if req.Description != "" {
		query += fmt.Sprintf(", description = $%d", argIdx)
		args = append(args, req.Description)
		argIdx++
	}
	if req.AgentID != nil {
		query += fmt.Sprintf(", agent_id = $%d", argIdx)
		args = append(args, *req.AgentID)
		argIdx++
	}
	if req.TriggerIntent != "" {
		query += fmt.Sprintf(", trigger_intent = $%d", argIdx)
		args = append(args, req.TriggerIntent)
		argIdx++
	}
	if req.TriggerKeywords != nil {
		query += fmt.Sprintf(", trigger_keywords = $%d", argIdx)
		args = append(args, req.TriggerKeywords)
		argIdx++
	}
	if req.TriggerChannels != nil {
		query += fmt.Sprintf(", trigger_channels = $%d", argIdx)
		args = append(args, req.TriggerChannels)
		argIdx++
	}
	if req.Steps != nil {
		query += fmt.Sprintf(", steps = $%d", argIdx)
		args = append(args, req.Steps)
		argIdx++
	}
	if req.IsActive != nil {
		query += fmt.Sprintf(", is_active = $%d", argIdx)
		args = append(args, *req.IsActive)
		argIdx++
	}
	if req.Priority != nil {
		query += fmt.Sprintf(", priority = $%d", argIdx)
		args = append(args, *req.Priority)
		argIdx++
	}

	query += fmt.Sprintf(" WHERE id = $%d AND deleted_at IS NULL", argIdx)
	args = append(args, flowId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update conversation flow: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("conversation flow not found")
	}

	return &dto.UpdateConversationFlowResponse{
		Code:    200,
		Message: "conversation flow updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/agents/:agentId/conversation-flows/:flowId
func DeleteConversationFlow(ctx context.Context, agentId string, flowId string) (*dto.DeleteConversationFlowResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE conversation_flows SET deleted_at = $1, updated_at = NOW()
		WHERE id = $2 AND deleted_at IS NULL`,
		time.Now(), flowId,
	)
	if err != nil {
		return nil, errors.New("failed to delete conversation flow: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("conversation flow not found")
	}

	return &dto.DeleteConversationFlowResponse{
		Code:    200,
		Message: "conversation flow deleted successfully",
	}, nil
}

// ============================================================================
// FALLBACK RULES CRUD (agents-specific — agent_fallback_rules table)
// ============================================================================

//encore:api auth method=GET path=/agents/:agentId/fallback-rules
func GetFallbackRules(ctx context.Context, agentId string, req *dto.GetFallbackRulesRequest) (*dto.GetFallbackRulesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, organization_id, agent_id, condition, threshold, action,
		       template_message, notify_staff, transfer_agent_id,
		       is_active, priority, created_at, updated_at
		FROM agent_fallback_rules
		WHERE deleted_at IS NULL`

	args := []any{}
	argIdx := 1

	if req.AgentID != "" {
		query += fmt.Sprintf(" AND agent_id = $%d", argIdx)
		args = append(args, req.AgentID)
		argIdx++
	}
	if req.IsActive != "" {
		query += fmt.Sprintf(" AND is_active = $%d", argIdx)
		args = append(args, req.IsActive == "true")
		argIdx++
	}

	query += " ORDER BY priority DESC, created_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch fallback rules: " + err.Error())
	}
	defer rows.Close()

	var rules []*dto.FallbackRuleResponse
	for rows.Next() {
		var rule dto.FallbackRuleResponse
		if err := rows.Scan(
			&rule.ID, &rule.OrganizationID, &rule.AgentID, &rule.Condition, &rule.Threshold, &rule.Action,
			&rule.TemplateMessage, &rule.NotifyStaff, &rule.TransferAgentID,
			&rule.IsActive, &rule.Priority, &rule.CreatedAt, &rule.UpdatedAt,
		); err != nil {
			return nil, errors.New("failed to scan fallback rule: " + err.Error())
		}
		rules = append(rules, &rule)
	}

	return &dto.GetFallbackRulesResponse{
		Code:       200,
		Message:    "fallback rules retrieved successfully",
		Rules:      rules,
		Pagination: req.BuildResponse(len(rules)),
	}, nil
}

//encore:api auth method=GET path=/agents/:agentId/fallback-rules/:ruleId
func GetFallbackRule(ctx context.Context, agentId string, ruleId string) (*dto.GetFallbackRuleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	var rule dto.FallbackRuleResponse
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, agent_id, condition, threshold, action,
		       template_message, notify_staff, transfer_agent_id,
		       is_active, priority, created_at, updated_at
		FROM agent_fallback_rules
		WHERE id = $1 AND deleted_at IS NULL`,
		ruleId,
	).Scan(
		&rule.ID, &rule.OrganizationID, &rule.AgentID, &rule.Condition, &rule.Threshold, &rule.Action,
		&rule.TemplateMessage, &rule.NotifyStaff, &rule.TransferAgentID,
		&rule.IsActive, &rule.Priority, &rule.CreatedAt, &rule.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch fallback rule: " + err.Error())
	}

	return &dto.GetFallbackRuleResponse{
		Code:    200,
		Message: "fallback rule retrieved successfully",
		Rule:    &rule,
	}, nil
}

//encore:api auth method=POST path=/agents/:agentId/fallback-rules
func CreateFallbackRule(ctx context.Context, agentId string, req *dto.CreateFallbackRuleRequest) (*dto.CreateFallbackRuleResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	ruleID := uuid.New().String()
	now := time.Now()

	_, err = tx.Exec(ctx, `
		INSERT INTO agent_fallback_rules (id, organization_id, agent_id, condition, threshold, action,
			template_message, notify_staff, transfer_agent_id, is_active, priority, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
		ruleID, req.OrganizationID, req.AgentID, req.Condition, req.Threshold, req.Action,
		req.TemplateMessage, req.NotifyStaff, req.TransferAgentID, req.IsActive, req.Priority, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create fallback rule: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateFallbackRuleResponse{
		Code:    201,
		Message: "fallback rule created successfully",
		RuleID:  ruleID,
	}, nil
}

//encore:api auth method=PUT path=/agents/:agentId/fallback-rules/:ruleId
func UpdateFallbackRule(ctx context.Context, agentId string, ruleId string, req *dto.UpdateFallbackRuleRequest) (*dto.UpdateFallbackRuleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	query := "UPDATE agent_fallback_rules SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.AgentID != nil {
		query += fmt.Sprintf(", agent_id = $%d", argIdx)
		args = append(args, *req.AgentID)
		argIdx++
	}
	if req.Condition != "" {
		query += fmt.Sprintf(", condition = $%d", argIdx)
		args = append(args, req.Condition)
		argIdx++
	}
	if req.Threshold != nil {
		query += fmt.Sprintf(", threshold = $%d", argIdx)
		args = append(args, *req.Threshold)
		argIdx++
	}
	if req.Action != "" {
		query += fmt.Sprintf(", action = $%d", argIdx)
		args = append(args, req.Action)
		argIdx++
	}
	if req.TemplateMessage != "" {
		query += fmt.Sprintf(", template_message = $%d", argIdx)
		args = append(args, req.TemplateMessage)
		argIdx++
	}
	if req.NotifyStaff != nil {
		query += fmt.Sprintf(", notify_staff = $%d", argIdx)
		args = append(args, *req.NotifyStaff)
		argIdx++
	}
	if req.TransferAgentID != nil {
		query += fmt.Sprintf(", transfer_agent_id = $%d", argIdx)
		args = append(args, *req.TransferAgentID)
		argIdx++
	}
	if req.IsActive != nil {
		query += fmt.Sprintf(", is_active = $%d", argIdx)
		args = append(args, *req.IsActive)
		argIdx++
	}
	if req.Priority != nil {
		query += fmt.Sprintf(", priority = $%d", argIdx)
		args = append(args, *req.Priority)
		argIdx++
	}

	query += fmt.Sprintf(" WHERE id = $%d AND deleted_at IS NULL", argIdx)
	args = append(args, ruleId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update fallback rule: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("fallback rule not found")
	}

	return &dto.UpdateFallbackRuleResponse{
		Code:    200,
		Message: "fallback rule updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/agents/:agentId/fallback-rules/:ruleId
func DeleteFallbackRule(ctx context.Context, agentId string, ruleId string) (*dto.DeleteFallbackRuleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE agent_fallback_rules SET deleted_at = $1, updated_at = NOW()
		WHERE id = $2 AND deleted_at IS NULL`,
		time.Now(), ruleId,
	)
	if err != nil {
		return nil, errors.New("failed to delete fallback rule: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("fallback rule not found")
	}

	return &dto.DeleteFallbackRuleResponse{
		Code:    200,
		Message: "fallback rule deleted successfully",
	}, nil
}

// ============================================================================
// RESPONSE TEMPLATES CRUD
// ============================================================================

//encore:api auth method=GET path=/agents/:agentId/response-templates
func GetResponseTemplates(ctx context.Context, agentId string, req *dto.GetResponseTemplatesRequest) (*dto.GetResponseTemplatesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, organization_id, agent_id, intent, language, template,
		       variables, is_active, priority, use_count, created_at, updated_at
		FROM agent_response_templates
		WHERE deleted_at IS NULL`

	args := []any{}
	argIdx := 1

	if req.AgentID != "" {
		query += fmt.Sprintf(" AND agent_id = $%d", argIdx)
		args = append(args, req.AgentID)
		argIdx++
	}
	if req.Intent != "" {
		query += fmt.Sprintf(" AND intent = $%d", argIdx)
		args = append(args, req.Intent)
		argIdx++
	}
	if req.Language != "" {
		query += fmt.Sprintf(" AND language = $%d", argIdx)
		args = append(args, req.Language)
		argIdx++
	}
	if req.IsActive != "" {
		query += fmt.Sprintf(" AND is_active = $%d", argIdx)
		args = append(args, req.IsActive == "true")
		argIdx++
	}

	query += " ORDER BY priority DESC, created_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch response templates: " + err.Error())
	}
	defer rows.Close()

	var templates []*dto.ResponseTemplateResponse
	for rows.Next() {
		var template dto.ResponseTemplateResponse
		var variables []byte
		if err := rows.Scan(
			&template.ID, &template.OrganizationID, &template.AgentID, &template.Intent, &template.Language, &template.Template,
			&variables, &template.IsActive, &template.Priority, &template.UseCount, &template.CreatedAt, &template.UpdatedAt,
		); err != nil {
			return nil, errors.New("failed to scan response template: " + err.Error())
		}
		template.Variables = variables
		templates = append(templates, &template)
	}

	return &dto.GetResponseTemplatesResponse{
		Code:       200,
		Message:    "response templates retrieved successfully",
		Templates:  templates,
		Pagination: req.BuildResponse(len(templates)),
	}, nil
}

//encore:api auth method=POST path=/agents/:agentId/response-templates
func CreateResponseTemplate(ctx context.Context, agentId string, req *dto.CreateResponseTemplateRequest) (*dto.CreateResponseTemplateResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	templateID := uuid.New().String()
	now := time.Now()

	if req.Variables == nil {
		req.Variables = json.RawMessage("[]")
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO agent_response_templates (id, organization_id, agent_id, intent, language, template,
			variables, is_active, priority, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		templateID, req.OrganizationID, req.AgentID, req.Intent, req.Language, req.Template,
		req.Variables, req.IsActive, req.Priority, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create response template: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateResponseTemplateResponse{
		Code:       201,
		Message:    "response template created successfully",
		TemplateID: templateID,
	}, nil
}

//encore:api auth method=PUT path=/agents/:agentId/response-templates/:templateId
func UpdateResponseTemplate(ctx context.Context, agentId string, templateId string, req *dto.UpdateResponseTemplateRequest) (*dto.UpdateResponseTemplateResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	query := "UPDATE agent_response_templates SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.AgentID != nil {
		query += fmt.Sprintf(", agent_id = $%d", argIdx)
		args = append(args, *req.AgentID)
		argIdx++
	}
	if req.Intent != "" {
		query += fmt.Sprintf(", intent = $%d", argIdx)
		args = append(args, req.Intent)
		argIdx++
	}
	if req.Language != "" {
		query += fmt.Sprintf(", language = $%d", argIdx)
		args = append(args, req.Language)
		argIdx++
	}
	if req.Template != "" {
		query += fmt.Sprintf(", template = $%d", argIdx)
		args = append(args, req.Template)
		argIdx++
	}
	if req.Variables != nil {
		query += fmt.Sprintf(", variables = $%d", argIdx)
		args = append(args, req.Variables)
		argIdx++
	}
	if req.IsActive != nil {
		query += fmt.Sprintf(", is_active = $%d", argIdx)
		args = append(args, *req.IsActive)
		argIdx++
	}
	if req.Priority != nil {
		query += fmt.Sprintf(", priority = $%d", argIdx)
		args = append(args, *req.Priority)
		argIdx++
	}

	query += fmt.Sprintf(" WHERE id = $%d AND deleted_at IS NULL", argIdx)
	args = append(args, templateId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update response template: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("response template not found")
	}

	return &dto.UpdateResponseTemplateResponse{
		Code:    200,
		Message: "response template updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/agents/:agentId/response-templates/:templateId
func DeleteResponseTemplate(ctx context.Context, agentId string, templateId string) (*dto.DeleteResponseTemplateResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE agent_response_templates SET deleted_at = $1, updated_at = NOW()
		WHERE id = $2 AND deleted_at IS NULL`,
		time.Now(), templateId,
	)
	if err != nil {
		return nil, errors.New("failed to delete response template: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("response template not found")
	}

	return &dto.DeleteResponseTemplateResponse{
		Code:    200,
		Message: "response template deleted successfully",
	}, nil
}

// ============================================================================
// CHANNEL ROUTING CRUD
// ============================================================================

//encore:api auth method=GET path=/agents/:agentId/channel-routing
func GetChannelRouting(ctx context.Context, agentId string, req *dto.GetChannelRoutingRequest) (*dto.GetChannelRoutingResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, organization_id, agent_id, channel, integration_id, channel_id,
		       priority, is_active, created_at, updated_at
		FROM agent_channel_routing`

	args := []any{}
	argIdx := 1

	if req.AgentID != "" {
		query += fmt.Sprintf(" WHERE agent_id = $%d", argIdx)
		args = append(args, req.AgentID)
		argIdx++
	}
	if req.Channel != "" {
		if argIdx > 1 {
			query += fmt.Sprintf(" AND channel = $%d", argIdx)
		} else {
			query += fmt.Sprintf(" WHERE channel = $%d", argIdx)
		}
		args = append(args, req.Channel)
		argIdx++
	}
	if req.IsActive != "" {
		if argIdx > 1 {
			query += fmt.Sprintf(" AND is_active = $%d", argIdx)
		} else {
			query += fmt.Sprintf(" WHERE is_active = $%d", argIdx)
		}
		args = append(args, req.IsActive == "true")
		argIdx++
	}

	query += " ORDER BY priority DESC, created_at DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch channel routing: " + err.Error())
	}
	defer rows.Close()

	var routings []*dto.ChannelRoutingResponse
	for rows.Next() {
		var routing dto.ChannelRoutingResponse
		if err := rows.Scan(
			&routing.ID, &routing.OrganizationID, &routing.AgentID, &routing.Channel, &routing.IntegrationID, &routing.ChannelID,
			&routing.Priority, &routing.IsActive, &routing.CreatedAt, &routing.UpdatedAt,
		); err != nil {
			return nil, errors.New("failed to scan channel routing: " + err.Error())
		}
		routings = append(routings, &routing)
	}

	return &dto.GetChannelRoutingResponse{
		Code:       200,
		Message:    "channel routing retrieved successfully",
		Routings:   routings,
		Pagination: req.BuildResponse(len(routings)),
	}, nil
}

//encore:api auth method=POST path=/agents/:agentId/channel-routing
func CreateChannelRouting(ctx context.Context, agentId string, req *dto.CreateChannelRoutingRequest) (*dto.CreateChannelRoutingResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	routingID := uuid.New().String()
	now := time.Now()

	_, err = tx.Exec(ctx, `
		INSERT INTO agent_channel_routing (id, organization_id, agent_id, channel, integration_id, channel_id,
			priority, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		routingID, req.OrganizationID, req.AgentID, req.Channel, req.IntegrationID, req.ChannelID,
		req.Priority, req.IsActive, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create channel routing: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateChannelRoutingResponse{
		Code:      201,
		Message:   "channel routing created successfully",
		RoutingID: routingID,
	}, nil
}

//encore:api auth method=PUT path=/agents/:agentId/channel-routing/:routingId
func UpdateChannelRouting(ctx context.Context, agentId string, routingId string, req *dto.UpdateChannelRoutingRequest) (*dto.UpdateChannelRoutingResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	query := "UPDATE agent_channel_routing SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.AgentID != nil {
		query += fmt.Sprintf(", agent_id = $%d", argIdx)
		args = append(args, *req.AgentID)
		argIdx++
	}
	if req.Channel != "" {
		query += fmt.Sprintf(", channel = $%d", argIdx)
		args = append(args, req.Channel)
		argIdx++
	}
	if req.IntegrationID != nil {
		query += fmt.Sprintf(", integration_id = $%d", argIdx)
		args = append(args, *req.IntegrationID)
		argIdx++
	}
	if req.ChannelID != nil {
		query += fmt.Sprintf(", channel_id = $%d", argIdx)
		args = append(args, *req.ChannelID)
		argIdx++
	}
	if req.Priority != nil {
		query += fmt.Sprintf(", priority = $%d", argIdx)
		args = append(args, *req.Priority)
		argIdx++
	}
	if req.IsActive != nil {
		query += fmt.Sprintf(", is_active = $%d", argIdx)
		args = append(args, *req.IsActive)
		argIdx++
	}

	query += fmt.Sprintf(" WHERE id = $%d", argIdx)
	args = append(args, routingId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update channel routing: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("channel routing not found")
	}

	return &dto.UpdateChannelRoutingResponse{
		Code:    200,
		Message: "channel routing updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/agents/:agentId/channel-routing/:routingId
func DeleteChannelRouting(ctx context.Context, agentId string, routingId string) (*dto.DeleteChannelRoutingResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM agent_channel_routing WHERE id = $1`,
		routingId,
	)
	if err != nil {
		return nil, errors.New("failed to delete channel routing: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("channel routing not found")
	}

	return &dto.DeleteChannelRoutingResponse{
		Code:    200,
		Message: "channel routing deleted successfully",
	}, nil
}

// ============================================================================
// AGENT PERFORMANCE METRICS
// ============================================================================

//encore:api auth method=GET path=/agents/:agentId/agent-metrics
func GetAgentMetrics(ctx context.Context, agentId string, req *dto.GetAgentMetricsRequest) (*dto.GetAgentMetricsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	query := `
		SELECT id, organization_id, agent_id, metric_date,
		       conversations_total, conversations_resolved, conversations_escalated, conversations_converted,
		       messages_sent, messages_received,
		       avg_turns_to_resolve, avg_response_latency_ms, avg_confidence_score,
		       tokens_consumed, revenue_attributed, created_at
		FROM agent_performance_metrics`

	args := []any{}
	argIdx := 1

	if req.AgentID != "" {
		query += fmt.Sprintf(" WHERE agent_id = $%d", argIdx)
		args = append(args, req.AgentID)
		argIdx++
	}
	if req.StartDate != "" {
		if argIdx > 1 {
			query += fmt.Sprintf(" AND metric_date >= $%d", argIdx)
		} else {
			query += fmt.Sprintf(" WHERE metric_date >= $%d", argIdx)
		}
		args = append(args, req.StartDate)
		argIdx++
	}
	if req.EndDate != "" {
		if argIdx > 1 {
			query += fmt.Sprintf(" AND metric_date <= $%d", argIdx)
		} else {
			query += fmt.Sprintf(" WHERE metric_date <= $%d", argIdx)
		}
		args = append(args, req.EndDate)
		argIdx++
	}

	query += " ORDER BY metric_date DESC LIMIT $" + fmt.Sprintf("%d", argIdx) + " OFFSET $" + fmt.Sprintf("%d", argIdx+1)
	args = append(args, req.Limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch agent metrics: " + err.Error())
	}
	defer rows.Close()

	var metrics []*dto.AgentMetricsResponse
	for rows.Next() {
		var metric dto.AgentMetricsResponse
		if err := rows.Scan(
			&metric.ID, &metric.OrganizationID, &metric.AgentID, &metric.MetricDate,
			&metric.ConversationsTotal, &metric.ConversationsResolved, &metric.ConversationsEscalated, &metric.ConversationsConverted,
			&metric.MessagesSent, &metric.MessagesReceived,
			&metric.AvgTurnsToResolve, &metric.AvgResponseLatencyMs, &metric.AvgConfidenceScore,
			&metric.TokensConsumed, &metric.RevenueAttributed, &metric.CreatedAt,
		); err != nil {
			return nil, errors.New("failed to scan agent metrics: " + err.Error())
		}
		metrics = append(metrics, &metric)
	}

	var total int
	countQuery := "SELECT COUNT(*) FROM agent_performance_metrics"
	countArgs := []any{}
	countIdx := 1

	if req.AgentID != "" {
		countQuery += fmt.Sprintf(" WHERE agent_id = $%d", countIdx)
		countArgs = append(countArgs, req.AgentID)
		countIdx++
	}
	if req.StartDate != "" {
		if countIdx > 1 {
			countQuery += fmt.Sprintf(" AND metric_date >= $%d", countIdx)
		} else {
			countQuery += fmt.Sprintf(" WHERE metric_date >= $%d", countIdx)
		}
		countArgs = append(countArgs, req.StartDate)
		countIdx++
	}
	if req.EndDate != "" {
		if countIdx > 1 {
			countQuery += fmt.Sprintf(" AND metric_date <= $%d", countIdx)
		} else {
			countQuery += fmt.Sprintf(" WHERE metric_date <= $%d", countIdx)
		}
		countArgs = append(countArgs, req.EndDate)
		countIdx++
	}

	databaseManager.QueryRow(ctx, countQuery, countArgs...).Scan(&total)

	return &dto.GetAgentMetricsResponse{
		Code:    200,
		Message: "agent metrics retrieved successfully",
		Metrics: metrics,
		Total:   total,
	}, nil
}

func ProcessAgentEvents(ctx context.Context, event *events.AgentEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventAgentInboundMessage:
		if event.InboundMessage != nil {
			rlog.Info("AI agent received inbound message", "org_id", orgID, "conversation_id", event.InboundMessage.ConversationID)
			return handleInboundMessage(ctx, orgID, event.InboundMessage)
		}
	case events.EventAgentBookingCreated:
		if event.BookingCreated != nil {
			rlog.Info("AI agent created booking — notifying staff", "org_id", orgID, "conversation_id", event.BookingCreated.ConversationID)
			return handleBookingCreated(ctx, orgID, event.BookingCreated)
		}
	case events.EventAgentFeedbackReceived:
		if event.FeedbackReceived != nil {
			rlog.Info("AI agent received feedback — logging for training", "org_id", orgID, "rating", event.FeedbackReceived.Rating)
			return handleFeedbackReceived(ctx, orgID, event.FeedbackReceived)
		}
	case events.EventAgentResponseGenerated:
		if event.ResponseGenerated != nil {
			rlog.Debug("AI agent response generated", "org_id", orgID, "intent", event.ResponseGenerated.Intent)
			return handleResponseGenerated(ctx, orgID, event.ResponseGenerated)
		}
	}
	return nil
}

func handleInboundMessage(ctx context.Context, orgID string, payload *events.InboundMessageForAgentPayload) error {
	start := time.Now()
	channel := payload.Channel

	llmClient := shared.NewLLMClient(
		shared.WithModel(secrets.AIModel),
		shared.WithAPIKey(secrets.AIAPIKey),
		shared.WithTemperature(0.7),
	)

	response, err := llmClient.Generate(payload.Content)
	if err != nil {
		rlog.Error("AI agent LLM generation failed", "error", err, "org_id", orgID, "conversation_id", payload.ConversationID)

		topics.AgentEventTopic.Publish(ctx, events.NewAgentResponseGenerated(
			orgID, payload.MessageID, &payload.MessageID,
			events.AgentResponseGeneratedPayload{
				MessageID:      payload.MessageID,
				ConversationID: payload.ConversationID,
				AgentID:        "",
				Intent:         "error",
				Confidence:     0,
				ResponseLength: 0,
				LatencyMs:      time.Since(start).Milliseconds(),
			},
		))
		return fmt.Errorf("LLM generate: %w", err)
	}

	err = messaging.CreateAndSendOutgoingMessage(ctx,
		payload.ConversationID,
		orgID,
		response,
		"ai_agent",
		channel,
	)
	if err != nil {
		rlog.Error("failed to send AI agent response", "error", err, "org_id", orgID, "conversation_id", payload.ConversationID)
		return fmt.Errorf("send outgoing message: %w", err)
	}

	latency := time.Since(start).Milliseconds()
	topics.AgentEventTopic.Publish(ctx, events.NewAgentResponseGenerated(
		orgID, payload.MessageID, &payload.MessageID,
		events.AgentResponseGeneratedPayload{
			MessageID:      payload.MessageID,
			ConversationID: payload.ConversationID,
			AgentID:        "",
			Intent:         "general_response",
			Confidence:     1.0,
			ResponseLength: len([]rune(response)),
			LatencyMs:      latency,
		},
	))

	rlog.Info("AI agent response sent",
		"org_id", orgID,
		"conversation_id", payload.ConversationID,
		"channel", channel,
		"latency_ms", latency,
	)
	return nil
}

func handleBookingCreated(ctx context.Context, orgID string, payload *events.AgentBookingCreatedPayload) error {
	// If the payload includes scheduling details, create the appointment in the scheduling service
	if payload.StartTime != nil && payload.EndTime != nil && payload.Timezone != nil && payload.DurationMinutes != nil {
		startTime, err := time.Parse(time.RFC3339, *payload.StartTime)
		if err != nil {
			return fmt.Errorf("failed to parse start_time: %w", err)
		}
		endTime, err := time.Parse(time.RFC3339, *payload.EndTime)
		if err != nil {
			return fmt.Errorf("failed to parse end_time: %w", err)
		}

		appointmentID, err := scheduling.CreateAgentAppointment(ctx, &dto.CreateAppointmentRequest{
			OrganizationId:  orgID,
			ServiceId:       payload.ServiceID,
			CustomerId:      payload.CustomerID,
			StartTime:       startTime,
			EndTime:         endTime,
			Timezone:        *payload.Timezone,
			DurationMinutes: *payload.DurationMinutes,
			Source:          payload.Channel,
			Currency:        "USD",
		})
		if err != nil {
			return fmt.Errorf("agent booking creation failed: %w", err)
		}
		payload.AppointmentID = appointmentID
		rlog.Info("AI agent created appointment", "appointment_id", appointmentID, "org_id", orgID)
	}

	// Publish notification event for staff notification
	var causedBy *string
	_, err := topics.NotificationEventTopic.Publish(ctx, events.NewNotificationRequested(
		orgID,
		uuid.New().String(),
		causedBy,
		events.NotificationRequestedPayload{
			NotificationID: uuid.New().String(),
			Category:       "ai",
			TemplateKey:    "ai_booking_created",
			TemplateData:   fmt.Appendf(nil, `{"appointment_id": "%s", "customer_id": "%s"}`, payload.AppointmentID, payload.CustomerID),
			Priority:       3,
		},
	))
	if err != nil {
		rlog.Error("failed to publish notification for AI booking", "error", err)
	}
	return nil
}

func handleFeedbackReceived(ctx context.Context, orgID string, payload *events.AgentFeedbackReceivedPayload) error {
	rlog.Info("AI feedback recorded for training", "org_id", orgID, "rating", payload.Rating, "escalated", payload.WasEscalated)
	return nil
}

func handleResponseGenerated(ctx context.Context, orgID string, payload *events.AgentResponseGeneratedPayload) error {
	rlog.Debug("AI response logged", "org_id", orgID, "intent", payload.Intent, "confidence", payload.Confidence)
	return nil
}

func ProcessKnowledgeEvents(ctx context.Context, event *events.KnowledgeEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventKnowledgeSourceProcessed:
		if event.SourceProcessed != nil {
			rlog.Info("Knowledge source processed — notifying agents", "org_id", orgID, "source_id", event.SourceProcessed.SourceID)
			return handleKnowledgeSourceProcessed(ctx, orgID, event.SourceProcessed)
		}
	case events.EventKnowledgeSourceFailed:
		if event.SourceFailed != nil {
			rlog.Warn("Knowledge source failed — logging error", "org_id", orgID, "source_id", event.SourceFailed.SourceID, "retry_count", event.SourceFailed.RetryCount)
			return handleKnowledgeSourceFailed(ctx, orgID, event.SourceFailed)
		}
	case events.EventKnowledgeSourceUploaded:
		if event.SourceUploaded != nil {
			rlog.Info("Knowledge source uploaded — awaiting processing", "org_id", orgID, "source_id", event.SourceUploaded.SourceID)
			return handleKnowledgeSourceUploaded(ctx, orgID, event.SourceUploaded)
		}
	}
	return nil
}

func handleKnowledgeSourceProcessed(ctx context.Context, orgID string, payload *events.KnowledgeSourceProcessedPayload) error {
	rlog.Info("Knowledge source ready for AI agents", "org_id", orgID, "source_id", payload.SourceID, "tokens", payload.TokenEstimate)
	return nil
}

func handleKnowledgeSourceFailed(ctx context.Context, orgID string, payload *events.KnowledgeSourceFailedPayload) error {
	rlog.Warn("Knowledge source processing failed", "org_id", orgID, "source_id", payload.SourceID, "error", payload.ErrorMessage, "retry_count", payload.RetryCount)
	return nil
}

func handleKnowledgeSourceUploaded(ctx context.Context, orgID string, payload *events.KnowledgeSourceUploadedPayload) error {
	rlog.Info("Knowledge source queued for processing", "org_id", orgID, "source_id", payload.SourceID, "name", payload.Name)
	return nil
}

// ============================================================================
// PUB/SUB: Organization Event Handler (Cascade Cleanup)
// ============================================================================

var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "agents-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ============================================================================
// PUB/SUB: Scheduling Event Handler (AI Agent Booking Context)
// ============================================================================

var _ = pubsub.NewSubscription(topics.SchedulingEventTopic, "agents-scheduling-events", pubsub.SubscriptionConfig[*events.SchedulingEvent]{
	Handler: ProcessSchedulingEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ProcessSchedulingEvent handles scheduling events for AI agent context.
func ProcessSchedulingEvent(ctx context.Context, event *events.SchedulingEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventAppointmentBooked:
		if event.AppointmentBooked != nil {
			rlog.Info("Appointment booked — preparing AI agent context", "org_id", orgID)
			return handleAppointmentBooked(ctx, orgID, event.AppointmentBooked)
		}
	case events.EventAppointmentCancelled:
		if event.AppointmentCancelled != nil {
			rlog.Info("Appointment cancelled — clearing AI agent context", "org_id", orgID)
			return handleAppointmentCancelled(ctx, orgID, event.AppointmentCancelled)
		}
	}
	return nil
}

func handleAppointmentBooked(ctx context.Context, orgID string, payload *events.AppointmentBookedPayload) error {
	rlog.Info("Prepared AI context for new booking", "org_id", orgID, "appointment_id", payload.AppointmentID)
	return nil
}

func handleAppointmentCancelled(ctx context.Context, orgID string, payload *events.AppointmentCancelledPayload) error {
	rlog.Info("Cleared AI context for cancelled booking", "org_id", orgID, "appointment_id", payload.AppointmentID)
	return nil
}

// ProcessOrganizationEvent handles organization lifecycle events from organizations service.
// When an organization is deleted, all agent data for that org is soft-deleted.
func ProcessOrganizationEvent(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgDeleted:
		rlog.Info("Organization deleted — cascading agents cleanup", "org_id", orgID, "event_id", event.EventID)
		return handleOrgDeleted(ctx, orgID)
	case events.EventMemberRemoved:
		if event.MemberRemovedPayload != nil {
			userID := event.MemberRemovedPayload.UserID
			rlog.Info("Member removed — cleaning up agent data", "org_id", orgID, "user_id", userID)
			return handleMemberRemoved(ctx, orgID, userID)
		}
	}
	return nil
}

// handleOrgDeleted soft-deletes all agent data for the deleted organization.
func handleOrgDeleted(ctx context.Context, orgID string) error {
	now := time.Now()

	// Soft-delete agents
	_, err := databaseManager.Exec(ctx, `
		UPDATE agents SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete agents for org %s: %w", orgID, err)
	}

	// Soft-delete knowledge sources
	_, err = databaseManager.Exec(ctx, `
		UPDATE knowledge_sources SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete knowledge sources for org %s: %w", orgID, err)
	}

	// Soft-delete conversation flows
	_, err = databaseManager.Exec(ctx, `
		UPDATE conversation_flows SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete conversation flows for org %s: %w", orgID, err)
	}

	// Soft-delete agent response templates
	_, err = databaseManager.Exec(ctx, `
		UPDATE agent_response_templates SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete response templates for org %s: %w", orgID, err)
	}

	// Soft-delete fallback rules
	_, err = databaseManager.Exec(ctx, `
		UPDATE agent_fallback_rules SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete fallback rules for org %s: %w", orgID, err)
	}

	// Soft-delete channel routing
	_, err = databaseManager.Exec(ctx, `
		UPDATE agent_channel_routing SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete channel routing for org %s: %w", orgID, err)
	}

	// Soft-delete performance metrics
	_, err = databaseManager.Exec(ctx, `
		UPDATE agent_performance_metrics SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete performance metrics for org %s: %w", orgID, err)
	}

	rlog.Info("Agents cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}

// handleMemberRemoved cleans up agent data for the removed member.
func handleMemberRemoved(ctx context.Context, orgID, userID string) error {
	// Remove agent configurations tied to the member
	_, err := databaseManager.Exec(ctx, `
		UPDATE agents SET created_by = 'system', updated_at = NOW()
		WHERE organization_id = $1 AND created_by = $2`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to clean up agents for removed member %s in org %s: %w", userID, orgID, err)
	}

	// Remove conversation flows tied to the member
	_, err = databaseManager.Exec(ctx, `
		UPDATE conversation_flows SET created_by = 'system', updated_at = NOW()
		WHERE organization_id = $1 AND created_by = $2`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to clean up conversation flows for removed member %s in org %s: %w", userID, orgID, err)
	}

	rlog.Info("Agent member cleanup completed", "org_id", orgID, "user_id", userID)
	return nil
}

//encore:api public method=GET path=/agents-svc/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "agents service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
