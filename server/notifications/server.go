package notifications

import (
	"context"
	"database/sql"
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
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager = sqldb.Named("clockee")
	//wshub                    = shared.NewHub(shared.DefaultConfig)
	sseHub                   = shared.NewSSEHub(shared.SSEDefaultConfig)
	NotificationEventManager = pubsub.NewTopic[*entities.NotificationEvent]("notification-events", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
)

// Subscribe to notification events and handle them with SendNotification
var _ = pubsub.NewSubscription(NotificationEventManager, "notification-events", pubsub.SubscriptionConfig[*entities.NotificationEvent]{
	Handler: SendNotification,
	RetryPolicy: &pubsub.RetryPolicy{ // Added retry policy for reliability
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

//encore:api auth raw method=GET path=/sse/notifications
func NotificationStream(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("WebSocket connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	sseHub.ServeSSE(w, r)
}

//encore:api auth method=POST path=/notifications
func CreateNotification(ctx context.Context, req *dto.CreateNotificationRequest) (*dto.CreateNotificationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Validate the request body
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user has access to the organization (if organization_id is provided)
	if req.OrganizationId != "" {
		var count int
		err = tx.QueryRow(ctx, `
			SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2`,
			userID, req.OrganizationId).Scan(&count)
		if err != nil {
			return nil, errors.New("failed to verify organization membership: " + err.Error())
		}
		if count == 0 {
			return nil, errors.New("user is not a member of the organization")
		}
	}

	// Create notification with idempotency check (using a unique key if needed, e.g., req.IdempotencyKey)
	notificationID := uuid.New().String()
	notification := &entities.Notification{
		Id:             notificationID,
		UserId:         req.UserId,
		OrganizationId: req.OrganizationId,
		Title:          req.Title,
		Message:        req.Message,
		Type:           req.Type,
		Priority:       req.Priority,
		Metadata:       req.Metadata,
		Status:         "unread",
		CreatedAt:      time.Now(),
		UpdatedAt:      time.Now(),
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO notifications (id, user_id, organization_id, title, message, type, priority, metadata, status, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		notification.Id, notification.UserId, notification.OrganizationId, notification.Title,
		notification.Message, notification.Type, notification.Priority, notification.Metadata,
		notification.Status, notification.CreatedAt, notification.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create notification: " + err.Error())
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Optionally publish to pubsub for async processing if not immediate
	// But since it's in-app, perhaps send via WS immediately if type 'in_app'
	if req.Type == "in_app" {
		jsonNotification, err := json.Marshal(notification)
		if err != nil {
			return nil, errors.New("failed to marshal notification: " + err.Error())
		}
		// Assuming hub has a method to send to specific user
		sseHub.SendTo(req.UserId, jsonNotification)
	}

	rlog.Info("Notification created", "notification_id", notificationID, "user_id", req.UserId)

	return &dto.CreateNotificationResponse{
		Code:         201,
		Message:      "notification created successfully",
		Notification: notification,
	}, nil
}

//encore:api auth method=GET path=/notifications
func GetNotifications(ctx context.Context, params *dto.GetNotificationsRequest) (*dto.GetNotificationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Normalize pagination
	params.PageRequest.Normalize()
	limit := params.Limit
	offset := params.Offset()

	// Get total number of notifications (optimized with index)
	var total int
	err := databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM notifications WHERE user_id = $1`,
		userID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count notifications: " + err.Error())
	}

	// Get notifications (use prepared stmt if frequent)
	rows, err := databaseManager.Query(ctx, `
		SELECT id, user_id, organization_id, title, message, type, priority, metadata, status, read_at, created_at, updated_at
		FROM notifications
		WHERE user_id = $1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3`,
		userID, limit, offset)
	if err != nil {
		return nil, errors.New("failed to get notifications: " + err.Error())
	}
	defer rows.Close()

	var notifications []*entities.Notification
	for rows.Next() {
		var n entities.Notification
		var readAt sql.NullTime
		var orgId sql.NullString

		err := rows.Scan(&n.Id, &n.UserId, &orgId, &n.Title, &n.Message, &n.Type, &n.Priority, &n.Metadata, &n.Status, &readAt, &n.CreatedAt, &n.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan notification: " + err.Error())
		}

		if readAt.Valid {
			n.ReadAt = readAt.Time
		}

		if orgId.Valid {
			n.OrganizationId = orgId.String
		}

		notifications = append(notifications, &n)
	}

	if err := rows.Err(); err != nil {
		return nil, errors.New("failed to iterate over notifications: " + err.Error())
	}

	// Build pagination response
	pageInfo := params.PageRequest.BuildResponse(total)

	return &dto.GetNotificationsResponse{
		Code:          200,
		Message:       "notifications retrieved successfully",
		Notifications: notifications,
		Pagination:    pageInfo,
	}, nil
}

//encore:api auth method=DELETE path=/notifications
func DeleteNotifications(ctx context.Context) (*dto.DeleteNotificationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Delete all notifications for user (use batch if large)
	_, err := databaseManager.Exec(ctx, `
		DELETE FROM notifications WHERE user_id = $1`, userID)
	if err != nil {
		return nil, errors.New("failed to delete notifications: " + err.Error())
	}

	rlog.Info("Deleted notifications", "user_id", userID)

	return &dto.DeleteNotificationsResponse{
		Code:    200,
		Message: "notifications deleted successfully",
	}, nil
}

//encore:api auth method=PATCH path=/notifications/mark-read
func MarkAllNotificationRead(ctx context.Context) (*dto.MarkAllNotificationReadResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Mark all unread notifications as read (optimized to only update unread)
	_, err := databaseManager.Exec(ctx, `
		UPDATE notifications
		SET status = 'read', read_at = $1, updated_at = $2
		WHERE user_id = $3 AND status = 'unread'`,
		time.Now(), time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to mark notifications as read: " + err.Error())
	}

	rlog.Info("Marked notifications as read", "user_id", userID)

	return &dto.MarkAllNotificationReadResponse{
		Code:    200,
		Message: "all notifications marked as read",
	}, nil
}

//encore:api auth method=PATCH path=/notifications/mark-read/:id
func MarkNotificationRead(ctx context.Context, id string) (*dto.MarkNotificationReadResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction for consistency
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify notification belongs to user
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM notifications WHERE id = $1 AND user_id = $2`,
		id, userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify notification ownership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("notification not found or access denied")
	}

	// Mark notification as read
	_, err = tx.Exec(ctx, `
		UPDATE notifications
		SET status = 'read', read_at = $1, updated_at = $2
		WHERE id = $3`,
		time.Now(), time.Now(), id)
	if err != nil {
		return nil, errors.New("failed to mark notification as read: " + err.Error())
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("Marked notification as read", "notification_id", id, "user_id", userID)

	return &dto.MarkNotificationReadResponse{
		Code:    200,
		Message: "notification marked as read",
	}, nil
}

// SendNotification handles sending notifications to users.
func SendNotification(ctx context.Context, event *entities.NotificationEvent) error {
	rlog.Info("Processing notification event", "event_id", event.Id)

	// Implement multi-channel sending based on event.Type
	switch event.Type {
	case "email":
		// Send email (placeholder; integrate with email service)
		rlog.Info("Sending email notification", "event_id", event.Id)
	case "sms":
		// Send SMS
		rlog.Info("Sending SMS notification", "event_id", event.Id)
	case "push":
		// Send push
		rlog.Info("Sending push notification", "event_id", event.Id)
	case "in_app":
		// Send via WebSocket if user connected
		// Assuming hub.SendTo(event.UserId, event) or similar; extract userId from Metadata if needed
		// For example:
		// var userId string
		// json.Unmarshal(event.Metadata, &struct{UserId string `json:"user_id"`}{UserId: &userId})
		// hub.SendTo(userId, event)
		rlog.Info("Sending in-app notification via WS", "event_id", event.Id)
	default:
		rlog.Warn("Unknown notification type", "type", event.Type)
	}

	// Mark as sent in DB if stored
	// But since event is pubsub, perhaps update if id corresponds to notification id

	// Retry logic is handled by pubsub retry policy

	rlog.Info("Notification event processed successfully", "event_id", event.Id)

	return nil
}
