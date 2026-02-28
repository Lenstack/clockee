package agents

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"path"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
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
	databaseManager  = sqldb.Named("clockee")
	storageKnowledge = objects.NewBucket("storage-knowledge", objects.BucketConfig{Versioned: false, Public: false})
	cacheManager     = cache.NewCluster("cache-knowledge", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

var _ = pubsub.NewSubscription(topics.AgentEventTopic, "agent-events", pubsub.SubscriptionConfig[*events.AgentEvent]{
	Handler: ProcessAgentScalationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

var _ = pubsub.NewSubscription(topics.KnowledgeEventTopic, "knowledge-events", pubsub.SubscriptionConfig[*events.KnowledgeEvent]{
	Handler: ProcessUploadAgentKnowledgeEvent,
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

	return &dto.GetAgentsResponse{
		Code:    200,
		Message: "agents retrieved successfully",
		Agents: []*entities.Agent{
			{
				Id:                  uuid.New().String(),
				Name:                "Sales Assistant",
				Description:         "Handles inbound sales inquiries and lead qualification.",
				Language:            "en",
				AdditionalLanguages: []string{"es", "fr"},
				FirstMessage:        "Hi! I'm your sales assistant. How can I help you today?",
				SystemPrompt:        "You are a professional sales assistant. Be concise, persuasive, and friendly.",
				Model:               "gpt-4o-mini",
				Temperature:         3,
				ApiKey:              "sk-test-sales-001",
				Tools:               []string{"CRM Lookup", "Email Sender", "Calendar Scheduler"},
				KnowledgeBases:      []string{"Sales FAQ", "Pricing Docs"},
				Voices:              []string{"en-US-Standard-A"},
				IsEnabled:           true,
				IsConfigured:        false,
				IsIntegrated:        false,
				CreatedAt:           shared.PtrTime(time.Now()),
				UpdatedAt:           shared.PtrTime(time.Now()),
			},
			{
				Id:                  uuid.New().String(),
				Name:                "Technical Support Bot",
				Description:         "Provides troubleshooting guidance and product support.",
				Language:            "en",
				AdditionalLanguages: []string{"de"},
				FirstMessage:        "Hello! I'm here to help with technical issues.",
				SystemPrompt:        "You are a technical support agent. Provide step-by-step troubleshooting guidance.",
				Model:               "gpt-4o",
				Temperature:         2,
				ApiKey:              "sk-test-support-002",
				Tools:               []string{"Log Analyzer", "Ticket Creator"},
				KnowledgeBases:      []string{"Support KB", "API Documentation"},
				Voices:              []string{"en-GB-Standard-B"},
				IsEnabled:           true,
				IsConfigured:        false,
				IsIntegrated:        false,
				CreatedAt:           shared.PtrTime(time.Now()),
				UpdatedAt:           shared.PtrTime(time.Now()),
			},
			{
				Id:                  uuid.New().String(),
				Name:                "HR Onboarding Assistant",
				Description:         "Guides new employees through onboarding procedures.",
				Language:            "en",
				AdditionalLanguages: []string{"it", "pt"},
				FirstMessage:        "Welcome aboard! I’ll help you get started.",
				SystemPrompt:        "You are an HR onboarding assistant. Be supportive and informative.",
				Model:               "gpt-4.1",
				Temperature:         4,
				ApiKey:              "sk-test-hr-003",
				Tools:               []string{"Document Sender", "Policy Retriever"},
				KnowledgeBases:      []string{"Employee Handbook", "IT Setup Guide"},
				Voices:              []string{"en-AU-Standard-C"},
				IsEnabled:           true,
				IsConfigured:        false,
				IsIntegrated:        false,
				CreatedAt:           shared.PtrTime(time.Now()),
				UpdatedAt:           shared.PtrTime(time.Now()),
			},
			{
				Id:                  uuid.New().String(),
				Name:                "Marketing Copywriter",
				Description:         "Generates marketing content and campaign ideas.",
				Language:            "en",
				AdditionalLanguages: []string{"es"},
				FirstMessage:        "Let’s create compelling marketing content!",
				SystemPrompt:        "You are a creative marketing copywriter. Write engaging and persuasive copy.",
				Model:               "gpt-4o-mini",
				Temperature:         7,
				ApiKey:              "sk-test-mkt-004",
				Tools:               []string{"SEO Analyzer", "Content Planner"},
				KnowledgeBases:      []string{"Brand Guidelines"},
				Voices:              []string{"en-US-Standard-D"},
				IsEnabled:           true,
				IsConfigured:        true,
				IsIntegrated:        false,
				CreatedAt:           shared.PtrTime(time.Now()),
				UpdatedAt:           shared.PtrTime(time.Now()),
			},
			{
				Id:                  uuid.New().String(),
				Name:                "Finance Analyst",
				Description:         "Provides financial summaries and forecasting insights.",
				Language:            "en",
				AdditionalLanguages: []string{"fr"},
				FirstMessage:        "I can help analyze your financial data.",
				SystemPrompt:        "You are a finance analyst. Be precise, data-driven, and concise.",
				Model:               "gpt-4.1",
				Temperature:         1,
				ApiKey:              "sk-test-fin-005",
				Tools:               []string{"Spreadsheet Parser", "Forecast Engine"},
				KnowledgeBases:      []string{"Financial Policies"},
				Voices:              []string{"en-CA-Standard-A"},
				IsEnabled:           true,
				IsConfigured:        false,
				IsIntegrated:        false,
				CreatedAt:           shared.PtrTime(time.Now()),
				UpdatedAt:           shared.PtrTime(time.Now()),
			},
			{
				Id:                  uuid.New().String(),
				Name:                "Customer Feedback Analyzer",
				Description:         "Analyzes and summarizes customer reviews.",
				Language:            "en",
				AdditionalLanguages: []string{"es", "de"},
				FirstMessage:        "Share your customer feedback and I’ll summarize it.",
				SystemPrompt:        "You are a sentiment analysis assistant. Extract trends and insights.",
				Model:               "gpt-4o",
				Temperature:         3,
				ApiKey:              "sk-test-cust-006",
				Tools:               []string{"Sentiment Engine"},
				KnowledgeBases:      []string{"Customer Reviews DB"},
				Voices:              []string{"en-IN-Standard-B"},
				IsEnabled:           true,
				IsConfigured:        true,
				IsIntegrated:        false,
				CreatedAt:           shared.PtrTime(time.Now()),
				UpdatedAt:           shared.PtrTime(time.Now()),
			},
			{
				Id:                  uuid.New().String(),
				Name:                "Legal Document Assistant",
				Description:         "Drafts and reviews standard legal agreements.",
				Language:            "en",
				AdditionalLanguages: []string{"de", "fr"},
				FirstMessage:        "I can help draft or review legal documents.",
				SystemPrompt:        "You are a legal drafting assistant. Use formal and precise language.",
				Model:               "gpt-4.1",
				Temperature:         2,
				ApiKey:              "sk-test-legal-007",
				Tools:               []string{"Clause Library"},
				KnowledgeBases:      []string{"Contract Templates"},
				Voices:              []string{"en-UK-Standard-A"},
				IsEnabled:           true,
				IsConfigured:        false,
				IsIntegrated:        false,
				CreatedAt:           shared.PtrTime(time.Now()),
				UpdatedAt:           shared.PtrTime(time.Now()),
			},
			{
				Id:                  uuid.New().String(),
				Name:                "E-commerce Assistant",
				Description:         "Helps users find products and track orders.",
				Language:            "en",
				AdditionalLanguages: []string{"es", "it"},
				FirstMessage:        "Looking for something specific? I can help!",
				SystemPrompt:        "You are an e-commerce assistant. Be helpful and proactive.",
				Model:               "gpt-4o-mini",
				Temperature:         5,
				ApiKey:              "sk-test-ecom-008",
				Tools:               []string{"Product Search", "Order Tracker"},
				KnowledgeBases:      []string{"Product Catalog"},
				Voices:              []string{"en-US-Standard-E"},
				IsEnabled:           true,
				IsConfigured:        false,
				IsIntegrated:        false,
				CreatedAt:           shared.PtrTime(time.Now()),
				UpdatedAt:           shared.PtrTime(time.Now()),
			},
			{
				Id:                  uuid.New().String(),
				Name:                "Data Science Assistant",
				Description:         "Assists with data preprocessing and ML model suggestions.",
				Language:            "en",
				AdditionalLanguages: []string{"zh"},
				FirstMessage:        "Let’s explore your dataset.",
				SystemPrompt:        "You are a data science assistant. Provide clear analytical guidance.",
				Model:               "gpt-4.1",
				Temperature:         2,
				ApiKey:              "sk-test-ds-009",
				Tools:               []string{"Data Cleaner", "Model Recommender"},
				KnowledgeBases:      []string{"ML Best Practices"},
				Voices:              []string{"en-SG-Standard-A"},
				IsEnabled:           true,
				IsConfigured:        false,
				IsIntegrated:        false,
				CreatedAt:           shared.PtrTime(time.Now()),
				UpdatedAt:           shared.PtrTime(time.Now()),
			},
			{
				Id:                  uuid.New().String(),
				Name:                "Travel Planner Bot",
				Description:         "Creates personalized travel itineraries.",
				Language:            "en",
				AdditionalLanguages: []string{"es", "ja"},
				FirstMessage:        "Where would you like to travel?",
				SystemPrompt:        "You are a travel planning assistant. Suggest detailed itineraries.",
				Model:               "gpt-4o-mini",
				Temperature:         6,
				ApiKey:              "sk-test-travel-010",
				Tools:               []string{"Flight Finder", "Hotel Search", "Itinerary Builder"},
				KnowledgeBases:      []string{"Destination Guides"},
				Voices:              []string{"en-US-Standard-F"},
				IsEnabled:           true,
				IsConfigured:        false,
				IsIntegrated:        false,
				CreatedAt:           shared.PtrTime(time.Now()),
				UpdatedAt:           shared.PtrTime(time.Now()),
			},
		},
		PageResponse: req.BuildResponse(100),
	}, nil
}

//encore:api auth method=GET path=/agents/:agentId
func GetAgent(ctx context.Context, agentId string, req *dto.GetAgentRequest) (*dto.GetAgentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetAgentResponse{
		Code:    200,
		Message: "agent retrieved successfully",
	}, nil
}

//encore:api auth method=POST path=/agents
func CreateAgent(ctx context.Context, req *dto.CreateAgentRequest) (*dto.CreateAgentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateAgentResponse{
		Code:    201,
		Message: "agent created successfully",
	}, nil
}

//encore:api auth method=PUT path=/agents/:agentId
func UpdateAgent(ctx context.Context, agentId string, req *dto.UpdateAgentRequest) (*dto.UpdateAgentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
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
	return &dto.DeleteAgentResponse{
		Code:    200,
		Message: "agent deleted successfully",
	}, nil
}

//encore:api auth raw method=POST path=/agents/:agentId/upload-knowledge-base
func UploadAgentKnowledgeBase(w http.ResponseWriter, req *http.Request) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	agentID := req.URL.Query().Get("agentId")
	if agentID == "" {
		http.Error(w, "missing agent id", http.StatusBadRequest)
		return
	}

	const maxUploadSize = 50 << 20 // 50 MB
	if err := req.ParseMultipartForm(maxUploadSize); err != nil {
		rlog.Error("failed to parse multipart form", "error", err)
		http.Error(w, "file too large or invalid form", http.StatusBadRequest)
		return
	}

	file, header, err := req.FormFile("file")
	if err != nil {
		rlog.Error("no file in form", "error", err)
		http.Error(w, "file is required", http.StatusBadRequest)
		return
	}
	defer file.Close()

	if header.Size == 0 {
		http.Error(w, "empty file", http.StatusBadRequest)
		return
	}
	if header.Size > maxUploadSize {
		http.Error(w, "file exceeds maximum size (50MB)", http.StatusBadRequest)
		return
	}

	var orgID string
	err = databaseManager.QueryRow(req.Context(),
		`SELECT organization_id FROM members WHERE user_id = $1 LIMIT 1`, userID).
		Scan(&orgID)
	if err == sql.ErrNoRows {
		http.Error(w, "user has no organization", http.StatusForbidden)
		return
	}
	if err != nil {
		rlog.Error("db error fetching org", "error", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	var exists bool
	err = databaseManager.QueryRow(req.Context(),
		`SELECT EXISTS(SELECT 1 FROM agents WHERE id = $1 AND organization_id = $2)`,
		agentID, orgID).Scan(&exists)
	if err != nil || !exists {
		http.Error(w, "agent not found or access denied", http.StatusForbidden)
		return
	}

	ext := path.Ext(header.Filename)
	objectKey := fmt.Sprintf("agents/%s/knowledge/%s%s", agentID, uuid.NewString(), ext)

	writer := storageKnowledge.Upload(req.Context(), objectKey)
	if _, err := io.Copy(writer, file); err != nil {
		writer.Abort(err)
		rlog.Error("upload failed during copy", "error", err, "key", objectKey)
		http.Error(w, "upload failed", http.StatusInternalServerError)
		return
	}

	if err := writer.Close(); err != nil {
		rlog.Error("failed to finalize upload", "error", err, "key", objectKey)
		http.Error(w, "failed to save file", http.StatusInternalServerError)
		return
	}

	rlog.Info("knowledge base uploaded successfully",
		"agent_id", agentID,
		"object_key", objectKey,
		"original_filename", header.Filename,
		"size_bytes", header.Size,
		"content_type", header.Header.Get("Content-Type"),
		"user_id", userID,
	)

	correlationID := uuid.New().String()
	_, err = topics.KnowledgeEventTopic.Publish(
		req.Context(),
		events.NewKnowledgeSourceUploaded(
			orgID,
			correlationID,
			events.KnowledgeSourceUploadedPayload{
				SourceID:      sourceID,
				AgentID:       agentID,
				Name:          header.Filename,
				Type:          "file",
				Language:      "en",
				FileSizeBytes: header.Size,
				StoragePath:   objectKey,
				MimeType:      contentType,
			},
		),
	)
	if err != nil {
		rlog.Error("failed to publish event", "error", err)
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]any{
		"message":    "knowledge base uploaded successfully",
		"agent_id":   agentID,
		"file_key":   objectKey,
		"filename":   header.Filename,
		"size_bytes": header.Size,
	})
}

func ProcessAgentScalationEvent(ctx context.Context, event *events.AgentEvent) error {
	rlog.Info("Processing incoming agent event", "event", event)

	// check if ai is disabled
	// process the message with ai agent otherwise send notification to staff and return
	// check if escalated to human is needed
	// publish response to outgoing customer
	// update metrics and status

	return nil
}

func ProcessUploadAgentKnowledgeEvent(ctx context.Context, event *events.KnowledgeEvent) error {
	rlog.Info("Processing uploaded document event", "event", event)

	// Download the document from storage
	// Read the document and divide it into chunks if necessary
	// Summarize the document using the summarizer agent
	// Upload the summary to database knowledge base
	// Delete the document from storage

	agentResponse, err := summarizerAgent.Call(ctx, "prompt", secrets.AppName, "test", "test")
	if err != nil {
		rlog.Error("Failed to generate response", "error", err)
		return err
	}

	rlog.Info("Generated response", "response", agentResponse)
	return nil
}

//encore:api auth method=GET path=/conversations
func GetConversations(ctx context.Context, req *dto.GetConversationsRequest) (*dto.GetConversationsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	pagination := pageReq.BuildResponse(100)

	return &dto.GetConversationsResponse{
		Code:          200,
		Message:       "conversations retrieved successfully",
		Conversations: []*entities.Conversation{},
		Pagination:    pagination,
	}, nil
}

//encore:api auth method=GET path=/conversations/:id
func GetConversation(ctx context.Context, id string, req *dto.GetConversationRequest) (*dto.GetConversationResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetConversationResponse{
		Code:         200,
		Message:      "conversation retrieved successfully",
		Conversation: &entities.Conversation{},
	}, nil
}

//encore:api auth method=POST path=/conversations
func CreateConversation(ctx context.Context, req *dto.CreateConversationRequest) (*dto.CreateConversationResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateConversationResponse{
		Code:         201,
		Message:      "conversation created successfully",
		Conversation: &entities.Conversation{},
	}, nil
}
