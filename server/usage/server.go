package usage

import (
	"context"
	"errors"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
)

var _ = pubsub.NewSubscription(shared.IncomingUsageEventManager, "incoming-messaging-events", pubsub.SubscriptionConfig[*entities.IncomingUsageEvent]{
	Handler: ProcessIncomingUsageEvent,
	RetryPolicy: &pubsub.RetryPolicy{ // Added retry policy for reliability
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

//encore:api auth method=GET path=/usage
func GetUsage(ctx context.Context) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("unauthorized")
	}
	return nil
}

func ProcessIncomingUsageEvent(ctx context.Context, event *entities.IncomingUsageEvent) error {
	rlog.Info("Processing incoming usage event", event)
	return nil
}
