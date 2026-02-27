package usage

import (
	"context"
	"errors"
	"time"

	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
)

var _ = pubsub.NewSubscription(topics.UsageEventTopic, "usage-events", pubsub.SubscriptionConfig[*events.UsageEvent]{
	Handler: ProcessIncomingUsageEvent,
	RetryPolicy: &pubsub.RetryPolicy{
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

func ProcessIncomingUsageEvent(ctx context.Context, event *events.UsageEvent) error {
	rlog.Info("Processing incoming usage event", event)
	return nil
}
