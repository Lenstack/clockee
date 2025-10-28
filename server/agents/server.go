package agents

import (
	"context"
	"errors"

	"encore.app/server/messaging"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
)

var _ = pubsub.NewSubscription(messaging.IncomingMessagingEventManager, "incoming-messaging-events", pubsub.SubscriptionConfig[*entities.IncomingMessagingEvent]{
	Handler: ProcessMessagingEvent,
})

//encore:api auth method=GET path=/agents
func GetAgents(ctx context.Context) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("unauthorized")
	}
	return nil
}

// ProcessMessagingEvent handles incoming messaging events and processes them with AI agents.
func ProcessMessagingEvent(ctx context.Context, event *entities.IncomingMessagingEvent) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("unauthorized")
	}

	// Here you would add the logic to process the messaging event with AI agents.
	// This could involve calling external AI services, processing the message content, etc.
	return nil
}
