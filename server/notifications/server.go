package notifications

import (
	"context"
	"errors"
	"net/http"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
)

var (
	hub                      = shared.NewHub(shared.DefaultConfig)
	NotificationEventManager = pubsub.NewTopic[*entities.NotificationEvent]("notification-events", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
)

// Subscribe to notification events and handle them with SendNotification
var _ = pubsub.NewSubscription(NotificationEventManager, "notification-events", pubsub.SubscriptionConfig[*entities.NotificationEvent]{
	Handler: SendNotification,
})

//encore:api auth raw method=GET path=/ws/notifications
func NotificationStream(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("WebSocket connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	hub.ServeWS(w, r)
}

//encore:api auth method=POST path=/notifications
func CreateNotification(ctx context.Context, req *dto.CreateNotificationRequest) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("Unauthorized")
	}

	return nil
}

//encore:api auth method=GET path=/notifications
func GetNotifications(ctx context.Context) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("Unauthorized")
	}

	return nil
}

//encore:api auth method=DELETE path=/notifications
func DeleteNotifications(ctx context.Context) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("Unauthorized")
	}

	return nil
}

//encore:api auth method=PATCH path=/notifications/mark-read
func MarkAllNotificationRead(ctx context.Context) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("Unauthorized")
	}

	return nil
}

//encore:api auth method=PATCH path=/notifications/mark-read/:id
func MarkNotificationRead(ctx context.Context, id string) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("Unauthorized")
	}

	return nil
}

// SendNotification handles sending notifications to users.
func SendNotification(ctx context.Context, event *entities.NotificationEvent) error {
	rlog.Info("Sending notification")
	return nil
}
