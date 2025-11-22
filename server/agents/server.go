package agents

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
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
	summarizerAgent, err = shared.NewDynamicAgent(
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

	coordinator, _ = shared.NewDynamicAgent(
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
	storageKnowledge = objects.NewBucket("storage-knowledge", objects.BucketConfig{Versioned: false})
	cacheManager     = cache.NewCluster("cache-knowledge", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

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

//encore:api auth raw method=POST path=/agents/:agentId/upload-knowledge-base
func UploadAgentKnowledgeBase(w http.ResponseWriter, req *http.Request) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return
	}

}

func ProcessIncomingMessagingEvent(ctx context.Context, event *entities.IncomingMessagingEvent) error {
	rlog.Info("Processing incoming messaging event", "event", event)

	// upsert conversation + customer once query
	customerId, conversation, err := upsertCustomerAndConversation(ctx, event.Message.Metadata.OrganizationId,
		event.Message.Metadata.SenderId, event.Message.Metadata.Channel, "", event.Message.Metadata.UserId)
	if err != nil {
		rlog.Error("Failed to upsert customer and conversation", "error", err)
		return err
	}

	rlog.Info("Upserted customer and conversation", "customerId", customerId, "conversationId", conversation.Id)

	// save message incoming to conversation
	// check if ai is disabled level integration or conversation
	// process the message with ai agent otherwise send notification to staff and return
	// check if escalated to human is needed
	// send response to customer
	// update metrics and conversation statuses

	var agentResponse string
	switch event.Message.MessageType {
	case "text":
		rlog.Info("Processing incoming message", "message", event.Message)

		agentResponse, err = coordinator.Call(ctx, event.Message.Content.Text, secrets.AppName, event.Message.Metadata.UserId, "test")
		if err != nil {
			rlog.Error("Failed to generate response", "error", err)
			return err
		}

		rlog.Info("Generated response", "response", agentResponse)
	default:
		rlog.Warn("Unknown message type", "type", event.Type)
	}

	shared.OutgoingMessagingEventManager.Publish(ctx, &entities.OutgoingMessagingEvent{
		MessagingEventBase: entities.MessagingEventBase{
			Id:        uuid.NewString(),
			Type:      entities.OutgoingEventType,
			Message:   event.Message,
			Status:    entities.MessagingStatusProcessed,
			CreatedAt: shared.Ptr(time.Now()),
		},
		Response: entities.OutgoingMessagePayload{
			Text: agentResponse,
		},
	})

	shared.IncomingUsageEventManager.Publish(ctx, &entities.IncomingUsageEvent{
		MetricKey: "ai_messages_per_month",
		Increment: 1,
		EventTime: time.Now(),
		Metadata: json.RawMessage(`{
			"organization_id": "` + event.Message.Metadata.OrganizationId + `",
			"conversation_id": "` + event.Message.Metadata.ConversationId + `",
			"channel": "` + string(event.Message.Metadata.Channel) + `"
		}`),
	})

	return nil
}

func ProcessUploadedDocumentEvent(ctx context.Context, event *entities.UploadedDocumentEvent) error {
	rlog.Info("Processing uploaded document event", "event", event)

	// Upload the document to storage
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

func upsertCustomerAndConversation(ctx context.Context, orgId string, externalUserId string, channel entities.MessagingChannel, externalConvId string, userId string) (customerId string, conversation *entities.Conversation, err error) {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return "", nil, err
	}
	defer tx.Rollback()

	// Upsert Customer
	err = tx.QueryRow(ctx, `
		INSERT INTO customers (id, organization_id, phone, created_at, updated_at)
		VALUES (gen_random_uuid(), $1, $2, NOW(), NOW())
		ON CONFLICT (organization_id, phone) DO UPDATE SET updated_at = NOW()
		RETURNING id
	`, orgId, externalUserId).Scan(&customerId)
	if err != nil {
		return
	}

	// Upsert Conversation
	var aiEnabled bool
	err = tx.QueryRow(ctx, `
		INSERT INTO conversations (
			id, organization_id, customer_id, integration_id, channel,
			external_id, external_user_id, ai_enabled, status
		) VALUES (
			gen_random_uuid(), $1, $2, (SELECT id FROM integrations WHERE organization_id=$1 AND provider=$3 LIMIT 1),
			$4, $5, $6, TRUE, 'active'
		)
		ON CONFLICT (external_id) DO UPDATE SET last_message_at = NOW()
		RETURNING id, ai_enabled
	`, orgId, customerId, "whatsapp", channel, externalConvId, externalUserId, userId).
		Scan(&conversation.Id, &aiEnabled)
	if err != nil {
		return
	}
	conversation.AiEnabled = aiEnabled
	tx.Commit()
	return
}
