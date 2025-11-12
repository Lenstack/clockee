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
	"github.com/google/uuid"
)

var secrets struct {
	AIModel  string
	AIAPIKey string
}

var (
	questionsAgent, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("Questions"),
		shared.AgentWithInstruction("You are a general assistant that answers questions directly. Refuse unrelated tasks."),
		shared.AgentWithTools([]string{"getBusinessKnowledge"}),
	)

	appointmentAgent, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("Appointments"),
		shared.AgentWithInstruction(`You only handle appointment queries. Use tools with userID from state['userID']. Refuse unrelated tasks.`),
		shared.AgentWithTools([]string{"getAppointments", "createAppointment", "updateAppointment", "deleteAppointment", "cancelAppointment", "rescheduleAppointment"}),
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

var _ = pubsub.NewSubscription(shared.IncomingMessagingEventManager, "incoming-messaging-events", pubsub.SubscriptionConfig[*entities.IncomingMessagingEvent]{
	Handler: ProcessIncomingMessagingEvent,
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

func ProcessIncomingMessagingEvent(ctx context.Context, event *entities.IncomingMessagingEvent) error {
	rlog.Info("Processing incoming messaging event", "event", event)

	go func() {
		respCtx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()

		agentResponse, err := coordinator.Call(respCtx, string(event.Payload), event.ConversationId, event.OrganizationId)
		if err != nil {
			rlog.Error("Failed to generate response", "error", err)
			return
		}

		shared.OutgoingMessagingEventManager.Publish(respCtx, &entities.OutgoingMessagingEvent{
			Id:             uuid.NewString(),
			ConversationId: event.ConversationId,
			Payload:        json.RawMessage(agentResponse),
		})

		shared.IncomingUsageEventManager.Publish(respCtx, &entities.IncomingUsageEvent{})
	}()

	return nil
}
