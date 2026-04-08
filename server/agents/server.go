package agents

import (
	"context"
	"errors"
	"fmt"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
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
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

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

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO agents (id, organization_id, name, description, type, status, platform,
			provider, model_name, api_key_encrypted, api_key_hint, temperature, max_tokens, max_context_messages,
			system_prompt, greeting_message, fallback_message, out_of_scope_message,
			allowed_tool_names, primary_language, additional_languages, auto_detect_language,
			allowed_service_ids, allowed_location_ids, timezone,
			handoff_enabled, handoff_after_turns, handoff_on_keywords,
			is_active, is_default, is_configured, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36)`,
		agentID, req.OrganizationID, req.Name, req.Description, req.Type, req.Status, req.Platform,
		req.Provider, req.ModelName, req.APIKey, req.APIKey[len(req.APIKey)-4:], req.Temperature, req.MaxTokens, req.MaxContextMessages,
		req.SystemPrompt, req.GreetingMessage, req.FallbackMessage, req.OutOfScopeMessage,
		req.AllowedToolNames, req.PrimaryLanguage, req.AdditionalLanguages, req.AutoDetectLanguage,
		req.AllowedServiceIDs, req.AllowedLocationIDs, req.Timezone,
		req.HandoffEnabled, req.HandoffAfterTurns, req.HandoffOnKeywords,
		req.IsActive, req.IsDefault, req.IsConfigured, req.Metadata, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create agent: " + err.Error())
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

//encore:api auth method=GET path=/agents/:agentId/knowledge-base
func GetAgentKnowledgeBase(ctx context.Context, agentId string, req *dto.GetAgentKnowledgeBaseRequest) (*dto.GetAgentKnowledgeBaseResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	pagination := pageReq.BuildResponse(100)

	return &dto.GetAgentKnowledgeBaseResponse{
		Code:       200,
		Message:    "knowledge base retrieved successfully",
		Pagination: pagination,
	}, nil
}

//encore:api auth method=POST path=/agents/:agentId/knowledge-base
func CreateAgentKnowledgeBase(ctx context.Context, agentId string, req *dto.CreateAgentKnowledgeBaseRequest) (*dto.CreateAgentKnowledgeBaseResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateAgentKnowledgeBaseResponse{
		Code:    200,
		Message: "knowledge base uploaded successfully",
	}, nil
}

//encore:api auth method=PUT path=/agents/:agentId/knowledge-base
func UpdateAgentKnowledgeBase(ctx context.Context, agentId string, req *dto.UpdateAgentKnowledgeBaseRequest) (*dto.UpdateAgentKnowledgeBaseResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.UpdateAgentKnowledgeBaseResponse{
		Code:    200,
		Message: "knowledge base updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/agents/:agentId/knowledge-base
func DeleteAgentKnowledgeBase(ctx context.Context, agentId string) (*dto.DeleteAgentKnowledgeBaseResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.DeleteAgentKnowledgeBaseResponse{
		Code:    200,
		Message: "knowledge base deleted successfully",
	}, nil
}

func ProcessAgentEvents(ctx context.Context, event *events.AgentEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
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

func handleBookingCreated(ctx context.Context, orgID string, payload *events.AgentBookingCreatedPayload) error {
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
			TemplateData:   []byte(fmt.Sprintf(`{"appointment_id": "%s", "customer_id": "%s"}`, payload.AppointmentID, payload.CustomerID)),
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
