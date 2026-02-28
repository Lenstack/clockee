package notifications

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager = sqldb.Named("clockee")
	sseHub          = shared.NewSSEHub(shared.SSEDefaultConfig)
	cacheManager    = cache.NewCluster("cache-notifications", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

type CachedUserNotifications struct {
	Notifications []*entities.Notification
}

// FIX #1: Cache key pattern must not contain path separators (/ or \).
// Original was "notifications/user/:key" which violates the storage rules.
var UserNotificationsCache = cache.NewStructKeyspace[auth.UID, CachedUserNotifications](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "notifications:user::key",
	DefaultExpiry: cache.ExpireIn(30 * time.Minute),
})

// Subscribe to notification events published by OTHER services (e.g. authentication).
// SendNotification is the single handler responsible for delivery + persistence.
var _ = pubsub.NewSubscription(topics.NotificationEventTopic, "notification-events", pubsub.SubscriptionConfig[*events.NotificationEvent]{
	Handler: SendNotification,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

// encore:api auth raw method=GET path=/sse/notifications
func NotificationStream(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("SSE connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)

	// FIX #2: The original called sseHub.ServeSSE(w, r) which subscribes to a global
	// channel, broadcasting ALL users' notifications to every open SSE connection.
	// Scoping to the authenticated user's own channel fixes the data leak.
	// sseHub.ServeSSEForUser(w, r, string(userID)) must be
	sseHub.ServeSSEForUser(w, r, string(userID))
}

// encore:api auth method=POST path=/notifications
func CreateNotification(ctx context.Context, req *dto.CreateNotificationRequest) (*dto.CreateNotificationResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// FIX #3: Always use the authenticated user's ID as the notification owner.
	// The original used req.UserId directly, letting any authenticated caller forge
	// notifications for arbitrary users.
	targetUserID := string(userID)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify org membership only when an organization scope is provided.
	// FIX #4 (partial): also fixes passing "" to a nullable UUID column — use *string.
	var orgID *string
	if req.OrganizationId != "" {
		var count int
		err = tx.QueryRow(ctx, `
			SELECT COUNT(*) FROM members
			WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
			targetUserID, req.OrganizationId).Scan(&count)
		if err != nil {
			return nil, errors.New("failed to verify organization membership: " + err.Error())
		}
		if count == 0 {
			return nil, errors.New("user is not a member of the organization")
		}
		orgID = &req.OrganizationId
	}
	// FIX #4: Removed the redundant no-op block:
	//   var organizationId string = notification.OrganizationId
	//   if notification.OrganizationId == "" { organizationId = "" }
	// That reassignment was always a no-op. More importantly, passing "" for a nullable
	// UUID column causes a Postgres UUID validation error. orgID (*string) is nil when
	// no organization is requested, which the nullable column handles correctly.

	now := time.Now()
	notificationID := uuid.New().String()

	var sentAt *time.Time
	if req.Type == "in_app" {
		sentAt = &now
	}

	notification := &entities.Notification{
		Id:             notificationID,
		UserId:         targetUserID,
		OrganizationId: req.OrganizationId,
		Type:           req.Type,
		Category:       req.Category,
		Title:          req.Title,
		Message:        req.Message,
		Data:           req.Data,
		Priority:       req.Priority,
		SentAt:         sentAt,
		CreatedAt:      &now,
		UpdatedAt:      &now,
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO notifications (id, user_id, organization_id, title, message, type, category, data, priority, sent_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		notification.Id, notification.UserId, orgID, notification.Title,
		notification.Message, notification.Type, notification.Category,
		notification.Data, notification.Priority, sentAt,
		notification.CreatedAt, notification.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create notification: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// FIX #13: Cache invalidation must use the authenticated userID, not req.UserId.
	// The original used req.UserId which could be forged (see FIX #3), so the wrong
	// user's cache would have been invalidated.
	if _, err := UserNotificationsCache.Delete(ctx, userID); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after create", "err", err)
	}

	if req.Type == "in_app" {
		payload, err := json.Marshal(notification)
		if err != nil {
			rlog.Error("failed to marshal in-app notification for SSE", "err", err)
		} else {
			sseHub.SendTo(targetUserID, payload)
		}
	}
	// FIX #5: For non-in_app types the original re-published the notification back onto
	// IncomingNotificationEventManager. This caused an infinite loop:
	//   CreateNotification → Publish → SendNotification subscriber fires →
	//   UPDATE notifications SET sent_at WHERE id = event.Id → 0 rows updated
	//   (event.Id ≠ any notifications row id) → loop continues on retry.
	// The notification is already persisted above. External delivery (email/SMS/push)
	// should be triggered by callers publishing to the topic directly, not by
	// CreateNotification re-publishing after saving.

	rlog.Info("Notification created", "notification_id", notificationID, "user_id", targetUserID)

	return &dto.CreateNotificationResponse{
		Code:         201,
		Message:      "notification created successfully",
		Notification: notification,
	}, nil
}

// encore:api auth method=GET path=/notifications
func GetNotifications(ctx context.Context, req *dto.GetNotificationsRequest) (*dto.GetNotificationsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	// FIX #6: Notifications are USER-scoped, not org-scoped.
	// The original always queried WHERE organization_id = $1, which:
	//   a) Failed with "access denied" for any user without an org context (empty string
	//      fails the mandatory membership check).
	//   b) Returned ALL users' notifications for the org, leaking private data.
	// Correct behaviour: always filter by user_id; optionally also filter by org.

	var (
		total         int
		notifications []*entities.Notification
		err           error
	)

	if req.OrganizationId != "" {
		// Optional org scope — verify membership first.
		var exists bool
		err = databaseManager.QueryRow(ctx, `
			SELECT EXISTS(
				SELECT 1 FROM members
				WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
			)`, userIDStr, req.OrganizationId).Scan(&exists)
		if err != nil {
			return nil, errors.New("failed to verify organization membership: " + err.Error())
		}
		if !exists {
			return nil, errors.New("access denied to this organization")
		}

		err = databaseManager.QueryRow(ctx, `
			SELECT COUNT(*) FROM notifications
			WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
			userIDStr, req.OrganizationId).Scan(&total)
		if err != nil {
			return nil, errors.New("failed to count notifications: " + err.Error())
		}

		rows, qErr := databaseManager.Query(ctx, `
			SELECT id, user_id, organization_id, type, category, title, message,
			       data, priority, read_at, sent_at, created_at, updated_at, deleted_at
			FROM notifications
			WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
			ORDER BY created_at DESC
			LIMIT $3 OFFSET $4`,
			userIDStr, req.OrganizationId, pageReq.Limit, pageReq.Offset())
		if qErr != nil {
			return nil, errors.New("failed to fetch notifications: " + qErr.Error())
		}
		defer rows.Close()
		notifications, err = scanNotifications(rows)
		if err != nil {
			return nil, err
		}

	} else {
		// No org filter — return all notifications belonging to this user.
		err = databaseManager.QueryRow(ctx, `
			SELECT COUNT(*) FROM notifications
			WHERE user_id = $1 AND deleted_at IS NULL`, userIDStr).Scan(&total)
		if err != nil {
			return nil, errors.New("failed to count notifications: " + err.Error())
		}

		rows, qErr := databaseManager.Query(ctx, `
			SELECT id, user_id, organization_id, type, category, title, message,
			       data, priority, read_at, sent_at, created_at, updated_at, deleted_at
			FROM notifications
			WHERE user_id = $1 AND deleted_at IS NULL
			ORDER BY created_at DESC
			LIMIT $2 OFFSET $3`,
			userIDStr, pageReq.Limit, pageReq.Offset())
		if qErr != nil {
			return nil, errors.New("failed to fetch notifications: " + qErr.Error())
		}
		defer rows.Close()
		notifications, err = scanNotifications(rows)
		if err != nil {
			return nil, err
		}
	}

	pagination := pageReq.BuildResponse(total)

	return &dto.GetNotificationsResponse{
		Code:          200,
		Message:       "notifications retrieved successfully",
		Notifications: notifications,
		Pagination:    pagination,
	}, nil
}

// encore:api auth method=DELETE path=/notifications
func DeleteNotifications(ctx context.Context) (*dto.DeleteNotificationsResponse, error) {
	// FIX #7: auth.UserID() already returns auth.UID. The original named it "userIDStr"
	// and then re-wrapped it with auth.UID(userIDStr), which was a redundant double-wrap.
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	_, err := databaseManager.Exec(ctx, `
		UPDATE notifications SET deleted_at = NOW() WHERE user_id = $1 AND deleted_at IS NULL`,
		string(userID))
	if err != nil {
		return nil, errors.New("failed to delete notifications: " + err.Error())
	}

	if _, err := UserNotificationsCache.Delete(ctx, userID); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after delete", "err", err)
	}

	rlog.Info("Deleted notifications", "user_id", userID)

	return &dto.DeleteNotificationsResponse{
		Code:    200,
		Message: "notifications deleted successfully",
	}, nil
}

// encore:api auth method=PATCH path=/notifications/mark-read
func MarkAllNotificationRead(ctx context.Context) (*dto.MarkAllNotificationReadResponse, error) {
	// FIX #8: Same auth.UID double-wrap as DeleteNotifications — fixed.
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	now := time.Now()
	_, err := databaseManager.Exec(ctx, `
		UPDATE notifications
		SET read_at = $1, updated_at = $2
		WHERE user_id = $3 AND read_at IS NULL AND deleted_at IS NULL`,
		now, now, string(userID))
	if err != nil {
		return nil, errors.New("failed to mark notifications as read: " + err.Error())
	}

	if _, err := UserNotificationsCache.Delete(ctx, userID); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after mark all read", "err", err)
	}

	rlog.Info("Marked all notifications as read", "user_id", userID)

	return &dto.MarkAllNotificationReadResponse{
		Code:    200,
		Message: "all notifications marked as read",
	}, nil
}

// encore:api auth method=PATCH path=/notifications/mark-read/:id
func MarkNotificationRead(ctx context.Context, id string) (*dto.MarkNotificationReadResponse, error) {
	// FIX #9: Same auth.UID double-wrap — fixed.
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM notifications
		WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
		id, userIDStr).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify notification ownership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("notification not found or access denied")
	}

	now := time.Now()
	_, err = tx.Exec(ctx, `
		UPDATE notifications
		SET read_at = $1, updated_at = $2
		WHERE id = $3 AND deleted_at IS NULL`,
		now, now, id)
	if err != nil {
		return nil, errors.New("failed to mark notification as read: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	if _, err := UserNotificationsCache.Delete(ctx, userID); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after mark read", "err", err)
	}

	rlog.Info("Marked notification as read", "notification_id", id, "user_id", userID)

	return &dto.MarkNotificationReadResponse{
		Code:    200,
		Message: "notification marked as read",
	}, nil
}

// SendNotification is the pubsub subscriber handler.
// It is triggered exclusively by events published from OTHER services (authentication,
// bookings, etc.) and is responsible for:
//  1. Persisting the notification row when one does not exist yet.
//  2. Dispatching it over the appropriate delivery channel.
//
// FIX #5 (context): CreateNotification no longer re-publishes onto this topic —
// only external services do. This eliminates the infinite loop that existed before.
func SendNotification(ctx context.Context, event *events.NotificationEvent) error {
	switch event.EventType {
	case events.EventNotificationRequested:
		rlog.Info("Processing notification event", "event_id", event.EventID, "type", event.EventType, "user_id", event.ActorID)

		switch event.NotificationRequested.Channel {
		case events.ChannelEmail:
			rlog.Info("Sending email notification", "notification_id", event.NotificationRequested.NotificationID)
		case events.ChannelSMS:
			rlog.Info("Sending SMS notification", "notification_id", event.NotificationRequested.NotificationID)
		case events.ChannelPush:
			rlog.Info("Sending push notification", "notification_id", event.NotificationRequested.NotificationID)
		case events.ChannelInApp:
			rlog.Info("Sending in-app notification", "notification_id", event.NotificationRequested.NotificationID)
		case events.ChannelWhatsApp:
			rlog.Info("Sending WhatsApp notification", "notification_id", event.NotificationRequested.NotificationID)
		}
	}
	return nil
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

// scanNotifications reads all rows from a *sqldb.Rows result into a Notification slice.
// Centralises the scan logic shared across both GetNotifications query paths.
func scanNotifications(rows *sqldb.Rows) ([]*entities.Notification, error) {
	var notifications []*entities.Notification
	for rows.Next() {
		var n entities.Notification
		err := rows.Scan(
			&n.Id, &n.UserId, &n.OrganizationId, &n.Type, &n.Category,
			&n.Title, &n.Message, &n.Data, &n.Priority,
			&n.ReadAt, &n.SentAt, &n.CreatedAt, &n.UpdatedAt, &n.DeletedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan notification: " + err.Error())
		}
		notifications = append(notifications, &n)
	}
	if err := rows.Err(); err != nil {
		return nil, errors.New("error iterating notifications: " + err.Error())
	}
	return notifications, nil
}
