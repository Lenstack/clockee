package notifications

import (
	"context"
	"errors"
	"fmt"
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
	databaseManager          = sqldb.Named("clockee")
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

	// Create notification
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

	// Set default values
	page := 1
	limit := 20
	if params != nil {
		if params.Page > 0 {
			page = params.Page
		}
		if params.Limit > 0 {
			limit = params.Limit
		}
	}
	offset := (page - 1) * limit

	// Build query conditions
	whereConditions := "WHERE user_id = $1"
	args := []any{userID}
	argIndex := 2

	if params != nil {
		if params.Status != "" {
			whereConditions += fmt.Sprintf(" AND status = $%d", argIndex)
			args = append(args, params.Status)
			argIndex++
		}
		if params.Type != "" {
			whereConditions += fmt.Sprintf(" AND type = $%d", argIndex)
			args = append(args, params.Type)
			argIndex++
		}
	}

	// Get total count
	var total int
	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM notifications %s", whereConditions)
	err := databaseManager.QueryRow(ctx, countQuery, args...).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count notifications: " + err.Error())
	}

	// Get notifications
	query := fmt.Sprintf(`
		SELECT id, user_id, organization_id, title, message, type, priority, metadata, status, read_at, created_at, updated_at
		FROM notifications %s
		ORDER BY created_at DESC
		LIMIT $%d OFFSET $%d`, whereConditions, argIndex, argIndex+1)

	args = append(args, limit, offset)

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch notifications: " + err.Error())
	}
	defer rows.Close()

	notifications := []*entities.Notification{}
	for rows.Next() {
		var notification entities.Notification
		var readAt *time.Time
		err := rows.Scan(
			&notification.Id, &notification.UserId, &notification.OrganizationId,
			&notification.Title, &notification.Message, &notification.Type,
			&notification.Priority, &notification.Metadata, &notification.Status,
			&readAt, &notification.CreatedAt, &notification.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan notification: " + err.Error())
		}
		if readAt != nil {
			notification.ReadAt = *readAt
		}
		notifications = append(notifications, &notification)
	}

	return &dto.GetNotificationsResponse{
		Code:          200,
		Message:       "notifications retrieved successfully",
		Notifications: notifications,
		Total:         total,
		Page:          page,
		Limit:         limit,
	}, nil
}

//encore:api auth method=DELETE path=/notifications
func DeleteNotifications(ctx context.Context) (*dto.DeleteNotificationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Delete all notifications for user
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

	// Mark all unread notifications as read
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

	// Start transaction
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

	// Here you would implement the logic to actually send notifications
	// For example:
	// - Send push notifications
	// - Send emails
	// - Send SMS
	// - Send WhatsApp messages
	// - Update WebSocket connections

	// For now, we'll just log the event
	rlog.Info("Notification event processed successfully", "event_id", event.Id)

	return nil
}
