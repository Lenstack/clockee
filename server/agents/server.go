package agents

import (
	"context"
	"errors"
	"time"

	"encore.app/server/shared"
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
		shared.AgentWithInstruction("You only answer."),
	)
	appointmentAgent, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("Appointments"),
		shared.AgentWithInstruction("You only handle appointment queries."),
		shared.AgentWithTools([]string{"getAppointments", "createAppointment", "updateAppointment", "deleteAppointment", "cancelAppointment", "rescheduleAppointment"}),
	)
	coordinator, _ = shared.NewDynamicAgent(
		shared.AgentWithModel(secrets.AIModel),
		shared.AgentWithAPIKey(secrets.AIAPIKey),
		shared.AgentWithName("Coordinator"),
		shared.AgentWithInstruction("You are a coordinator."),
		shared.AgentWithSubAgents(
			questionsAgent.Agent,
			appointmentAgent.Agent,
		),
	)
)

var _ = pubsub.NewSubscription(shared.IncomingMessagingEventManager, "incoming-messaging-events", pubsub.SubscriptionConfig[*entities.IncomingMessagingEvent]{
	Handler: ProcessIncomingMessagingEvent,
	RetryPolicy: &pubsub.RetryPolicy{ // Added retry policy for reliability
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

//encore:api auth method=GET path=/agents
func GetAgents(ctx context.Context) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("unauthorized")
	}
	return nil
}

func ProcessIncomingMessagingEvent(ctx context.Context, event *entities.IncomingMessagingEvent) error {
	rlog.Info("Processing incoming messaging event", event)

	coordinator.Call(ctx, "SAY Hello, world!", event.ConversationId)

	shared.OutgoingMessagingEventManager.Publish(ctx, &entities.OutgoingMessagingEvent{
		Id: uuid.NewString(),
	})

	shared.IncomingUsageEventManager.Publish(ctx, &entities.IncomingUsageEvent{})

	return nil
}
