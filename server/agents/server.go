package agents

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"github.com/google/uuid"
)

var secrets struct {
	AppName  string
	AIModel  string
	AIAPIKey string
}

var (
	summarizerAgent, err = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("DocumentSummarizer"),
		shared.AgentWithInstruction("You are a document summarizer. Summarize documents directly. Refuse unrelated tasks."),
		shared.AgentWithMaxTokens(500),
	)

	questionsAgent, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("Questions"),
		shared.AgentWithInstruction("You are a general assistant that answers questions directly. Refuse unrelated tasks."),
		shared.AgentWithTools([]string{"getBusinessKnowledge"}),
		shared.AgentWithMaxTokens(500),
	)

	appointmentAgent, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("Appointments"),
		shared.AgentWithInstruction(`You only handle appointment queries. Use tools with userID from state['userID']. Refuse unrelated tasks.`),
		shared.AgentWithTools([]string{"getAppointments", "createAppointment", "updateAppointment", "deleteAppointment", "cancelAppointment", "rescheduleAppointment"}),
		shared.AgentWithMaxTokens(500),
	)

	coordinator, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("Coordinator"),
		shared.AgentWithInstruction(`You are a coordinator. Delegate to 'Appointments' for appointment-related queries (e.g., get, create, update). Delegate to 'Questions' for general questions. Respond directly if simple.`),
		shared.AgentWithSubAgents(
			questionsAgent.Agent,
			appointmentAgent.Agent,
		),
	)
)

var cacheManager = cache.NewCluster("cache-knowledge", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})

var _ = pubsub.NewSubscription(shared.IncomingMessagingEventManager, "incoming-messaging-events", pubsub.SubscriptionConfig[*entities.IncomingMessagingEvent]{
	Handler: ProcessIncomingMessagingEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

var _ = pubsub.NewSubscription(shared.UploadedDocumentEventManager, "uploaded-document-events", pubsub.SubscriptionConfig[*entities.UploadedDocumentEvent]{
	Handler: ProcessUploadedDocumentEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

//encore:api auth method=GET path=/agents
func GetAgents(ctx context.Context) (*dto.GetAgentsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetAgentsResponse{
		Agents: []string{"Coordinator", "Questions", "Appointments"},
	}, nil
}

//encore:api auth method=POST path=/agents
func CreateAgent(ctx context.Context, request *dto.CreateAgentRequest) (*dto.CreateAgentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateAgentResponse{
		Code:    201,
		Message: "agent created successfully",
	}, nil
}

//encore:api auth method=POST path=/agents/:agentId/upload-knowledge-base
func UploadAgentKnowledgeBase(ctx context.Context, agentId string, request *dto.UploadAgentKnowledgeBaseRequest) (*dto.UploadAgentKnowledgeBaseResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UploadAgentKnowledgeBaseResponse{
		Code:    201,
		Message: "agent knowledge base uploaded successfully",
	}, nil
}

func ProcessIncomingMessagingEvent(ctx context.Context, event *entities.IncomingMessagingEvent) error {
	rlog.Info("Processing incoming messaging event", "event", event)

	agentResponse, err := coordinator.Call(ctx, "prompt", secrets.AppName, "test", "test")
	if err != nil {
		rlog.Error("Failed to generate response", "error", err)
		return err
	}

	shared.OutgoingMessagingEventManager.Publish(ctx, &entities.OutgoingMessagingEvent{
		Id:             uuid.NewString(),
		ConversationId: event.ConversationId,
		Payload:        json.RawMessage(agentResponse),
	})

	shared.IncomingUsageEventManager.Publish(ctx, &entities.IncomingUsageEvent{
		MetricKey: "ai_messages_per_month",
		Increment: 1,
		EventTime: time.Now(),
		Metadata: json.RawMessage(`{
			"organization_id": "` + event.OrganizationId + `",
			"conversation_id": "` + event.ConversationId + `",
			"platform": "` + event.Platform + `"
		}`),
	})

	return nil
}

func ProcessUploadedDocumentEvent(ctx context.Context, event *entities.UploadedDocumentEvent) error {
	rlog.Info("Processing uploaded document event", "event", event)

	agentResponse, err := summarizerAgent.Call(ctx, "prompt", secrets.AppName, "test", "test")
	if err != nil {
		rlog.Error("Failed to generate response", "error", err)
		return err
	}

	rlog.Info("Generated response", "response", agentResponse)
	return nil
}
