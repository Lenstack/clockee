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

var _ = pubsub.NewSubscription(shared.AgentScalationEventManager, "agent-scalation-events", pubsub.SubscriptionConfig[*entities.AgentScalationEvent]{
	Handler: ProcessAgentScalationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

var _ = pubsub.NewSubscription(shared.AgentKnowledgeEventManager, "agent-knowledge-events", pubsub.SubscriptionConfig[*entities.AgentKnowledgeEvent]{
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
		Code:         200,
		Message:      "agents retrieved successfully",
		Agents:       []*entities.Agent{},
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

	_, err = shared.AgentKnowledgeEventManager.Publish(req.Context(), &entities.AgentKnowledgeEvent{
		AgentId:      agentID,
		ObjectKey:    objectKey,
		OriginalName: header.Filename,
		SizeBytes:    header.Size,
		ContentType:  header.Header.Get("Content-Type"),
		UploadedBy:   string(agentID),
		UploadedAt:   shared.PtrTime(time.Now()),
	})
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

func ProcessAgentScalationEvent(ctx context.Context, event *entities.AgentScalationEvent) error {
	rlog.Info("Processing incoming agent event", "event", event)

	// check if ai is disabled
	// process the message with ai agent otherwise send notification to staff and return
	// check if escalated to human is needed
	// publish response to outgoing customer
	// update metrics and status

	return nil
}

func ProcessUploadAgentKnowledgeEvent(ctx context.Context, event *entities.AgentKnowledgeEvent) error {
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
