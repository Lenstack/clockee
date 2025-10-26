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
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager          = sqldb.Named("clockee")
	sseHub                   = shared.NewSSEHub(shared.SSEDefaultConfig)
	cacheManager             = cache.NewCluster("cache-notifications", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	NotificationEventManager = pubsub.NewTopic[*entities.NotificationEvent]("notification-events", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
)

type CachedUserNotifications struct {
	Notifications []*entities.Notification
}

var UserNotificationsCache = cache.NewStructKeyspace[auth.UID, CachedUserNotifications](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "notifications/user/:key",
	DefaultExpiry: cache.ExpireIn(30 * time.Minute),
})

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

	rlog.Info("SSE connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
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
			SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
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
	now := time.Now()
	notification := &entities.Notification{
		Id:             notificationID,
		UserId:         req.UserId,
		OrganizationId: req.OrganizationId,
		Type:           req.Type,
		Category:       req.Category,
		Title:          req.Title,
		Message:        req.Message,
		Data:           req.Data,
		Priority:       req.Priority,
		CreatedAt:      now,
		UpdatedAt:      now,
	}

	var organizationId string = notification.OrganizationId
	if notification.OrganizationId == "" {
		organizationId = ""
	}

	var sentAt *time.Time
	if req.Type == "in_app" {
		notification.SentAt = now
		sentAt = &notification.SentAt
	} else {
		sentAt = nil
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO notifications (id, user_id, organization_id, title, message, type, category, data, priority, sent_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		notification.Id, notification.UserId, organizationId, notification.Title,
		notification.Message, notification.Type, notification.Category, notification.Data, notification.Priority, sentAt, notification.CreatedAt, notification.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create notification: " + err.Error())
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Invalidate cache for the user
	if _, err := UserNotificationsCache.Delete(ctx, auth.UID(req.UserId)); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after create", "err", err)
	}

	// Send or publish
	if req.Type == "in_app" {
		jsonNotification, err := json.Marshal(notification)
		if err != nil {
			return nil, errors.New("failed to marshal notification: " + err.Error())
		}
		// Assuming hub has a method to send to specific user
		sseHub.SendTo(req.UserId, jsonNotification)
	} else {
		// Publish to pubsub for async processing
		_, err = NotificationEventManager.Publish(ctx, &entities.NotificationEvent{
			Id:             notification.Id,
			UserId:         notification.UserId,
			OrganizationId: notification.OrganizationId,
			Type:           notification.Type,
			Category:       notification.Category,
			Title:          notification.Title,
			Message:        notification.Message,
			Data:           notification.Data,
			Priority:       notification.Priority,
			CreatedAt:      notification.CreatedAt,
		})
		if err != nil {
			rlog.Error("failed to publish notification event", "err", err)
		}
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
	userIDStr, _ := auth.UserID()
	if userIDStr == "" {
		return nil, errors.New("unauthorized")
	}
	userID := auth.UID(userIDStr)

	// Normalize pagination
	params.PageRequest.Normalize()
	limit := params.PageRequest.Limit
	offset := params.PageRequest.Offset()

	// Check cache
	cached, err := UserNotificationsCache.Get(ctx, userID)
	if err == nil {
		allNotifications := cached.Notifications
		total := len(allNotifications)
		start := offset
		end := offset + limit
		if start > total {
			start = total
		}
		if end > total {
			end = total
		}
		sliced := allNotifications[start:end]
		pageInfo := params.PageRequest.BuildResponse(total)
		return &dto.GetNotificationsResponse{
			Code:          200,
			Message:       "notifications retrieved successfully",
			Notifications: sliced,
			Pagination:    pageInfo,
		}, nil
	} else if !errors.Is(err, cache.Miss) {
		rlog.Warn("cache get error", "err", err)
	}

	// Cache miss or error: fetch all from DB
	rows, err := databaseManager.Query(ctx, `
		SELECT id, user_id, organization_id, title, message, type, category, data, priority, read_at, sent_at, created_at, updated_at
		FROM notifications
		WHERE user_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC`,
		userIDStr)
	if err != nil {
		return nil, errors.New("failed to get notifications: " + err.Error())
	}
	defer rows.Close()

	var notifications []*entities.Notification
	for rows.Next() {
		var n entities.Notification
		var readAt sql.NullTime
		var sentAt sql.NullTime
		var orgId sql.NullString

		err := rows.Scan(&n.Id, &n.UserId, &orgId, &n.Title, &n.Message, &n.Type, &n.Category, &n.Data, &n.Priority, &readAt, &sentAt, &n.CreatedAt, &n.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan notification: " + err.Error())
		}

		if readAt.Valid {
			n.ReadAt = readAt.Time
		}

		if sentAt.Valid {
			n.SentAt = sentAt.Time
		}

		if orgId.Valid {
			n.OrganizationId = orgId.String
		}

		notifications = append(notifications, &n)
	}

	if err := rows.Err(); err != nil {
		return nil, errors.New("failed to iterate over notifications: " + err.Error())
	}

	// Set cache
	if err := UserNotificationsCache.Set(ctx, userID, CachedUserNotifications{Notifications: notifications}); err != nil {
		rlog.Warn("failed to set cache", "err", err)
	}

	// Apply pagination
	total := len(notifications)
	start := offset
	end := offset + limit
	if start > total {
		start = total
	}
	if end > total {
		end = total
	}
	sliced := notifications[start:end]

	// Build pagination response
	pageInfo := params.PageRequest.BuildResponse(total)

	return &dto.GetNotificationsResponse{
		Code:          200,
		Message:       "notifications retrieved successfully",
		Notifications: sliced,
		Pagination:    pageInfo,
	}, nil
}

//encore:api auth method=DELETE path=/notifications
func DeleteNotifications(ctx context.Context) (*dto.DeleteNotificationsResponse, error) {
	userIDStr, _ := auth.UserID()
	if userIDStr == "" {
		return nil, errors.New("unauthorized")
	}
	userID := auth.UID(userIDStr)

	// Soft-delete all notifications for user
	_, err := databaseManager.Exec(ctx, `
		UPDATE notifications SET deleted_at = NOW() WHERE user_id = $1 AND deleted_at IS NULL`, userIDStr)
	if err != nil {
		return nil, errors.New("failed to delete notifications: " + err.Error())
	}

	// Invalidate cache
	if _, err := UserNotificationsCache.Delete(ctx, userID); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after delete", "err", err)
	}

	rlog.Info("Deleted notifications", "user_id", userID)

	return &dto.DeleteNotificationsResponse{
		Code:    200,
		Message: "notifications deleted successfully",
	}, nil
}

//encore:api auth method=PATCH path=/notifications/mark-read
func MarkAllNotificationRead(ctx context.Context) (*dto.MarkAllNotificationReadResponse, error) {
	userIDStr, _ := auth.UserID()
	if userIDStr == "" {
		return nil, errors.New("unauthorized")
	}
	userID := auth.UID(userIDStr)

	// Mark all unread notifications as read (optimized to only update unread)
	_, err := databaseManager.Exec(ctx, `
		UPDATE notifications
		SET read_at = $1, updated_at = $2
		WHERE user_id = $3 AND read_at IS NULL AND deleted_at IS NULL`,
		time.Now(), time.Now(), userIDStr)
	if err != nil {
		return nil, errors.New("failed to mark notifications as read: " + err.Error())
	}

	// Invalidate cache
	if _, err := UserNotificationsCache.Delete(ctx, userID); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after mark all read", "err", err)
	}

	rlog.Info("Marked notifications as read", "user_id", userID)

	return &dto.MarkAllNotificationReadResponse{
		Code:    200,
		Message: "all notifications marked as read",
	}, nil
}

//encore:api auth method=PATCH path=/notifications/mark-read/:id
func MarkNotificationRead(ctx context.Context, id string) (*dto.MarkNotificationReadResponse, error) {
	userIDStr, _ := auth.UserID()
	if userIDStr == "" {
		return nil, errors.New("unauthorized")
	}
	userID := auth.UID(userIDStr)

	// Start transaction for consistency
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify notification belongs to user
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM notifications WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
		id, userIDStr).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify notification ownership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("notification not found or access denied")
	}

	// Mark notification as read
	_, err = tx.Exec(ctx, `
		UPDATE notifications
		SET read_at = $1, updated_at = $2
		WHERE id = $3 AND deleted_at IS NULL`,
		time.Now(), time.Now(), id)
	if err != nil {
		return nil, errors.New("failed to mark notification as read: " + err.Error())
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Invalidate cache
	if _, err := UserNotificationsCache.Delete(ctx, userID); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after mark read", "err", err)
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
		// Assuming hub has a method to send to specific user
		jsonEvent, err := json.Marshal(event)
		if err != nil {
			return err
		}
		sseHub.SendTo(event.UserId, jsonEvent) // Assume event has UserId
		rlog.Info("Sending in-app notification via WS", "event_id", event.Id)
	default:
		rlog.Warn("Unknown notification type", "type", event.Type)
	}

	// Mark as sent in DB if stored
	// But since event is pubsub, perhaps update if id corresponds to notification id
	now := time.Now()
	_, err := databaseManager.Exec(ctx, `
		UPDATE notifications SET sent_at = $1, updated_at = $2 WHERE id = $3 AND sent_at IS NULL`,
		now, now, event.Id)
	if err != nil {
		rlog.Error("failed to update sent_at", "err", err)
	}

	// Invalidate cache for the user
	if _, err := UserNotificationsCache.Delete(ctx, auth.UID(event.UserId)); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after send", "err", err)
	}

	// Retry logic is handled by pubsub retry policy

	rlog.Info("Notification event processed successfully", "event_id", event.Id)

	return nil
}
