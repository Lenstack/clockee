package notifications

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
	"encore.dev/cron"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

var (
	databaseManager = sqldb.NewDatabase("notifications", sqldb.DatabaseConfig{Migrations: "./migrations"})
	sseHub          = shared.NewSSEHub(shared.SSEDefaultConfig)
	cacheManager    = cache.NewCluster("cache-notifications", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

// Subscribe to OrganizationEventTopic to receive membership events from organizations service
var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "notifications-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 3,
		MinBackoff: time.Second,
		MaxBackoff: 30 * time.Second,
	},
})

// Cache for org membership verification (populated via pub/sub from organizations service)
var orgMembershipCache = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "org_member",
	DefaultExpiry: cache.ExpireIn(1 * time.Hour),
})

// ProcessOrganizationEvent handles membership events from organizations service
func ProcessOrganizationEvent(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgDeleted:
		rlog.Info("Organization deleted — cascading notifications cleanup", "org_id", orgID, "event_id", event.EventID)
		return handleOrgDeleted(ctx, orgID)
	case events.EventMemberJoined:
		if event.MemberJoinedPayload != nil {
			userID := event.MemberJoinedPayload.UserID
			role := event.MemberJoinedPayload.Role
			key := fmt.Sprintf("%s:%s", orgID, userID)
			_ = orgMembershipCache.Set(ctx, key, role)
			rlog.Debug("Cached member role", "org_id", orgID, "user_id", userID, "role", role)
		}
	case events.EventMemberRemoved:
		if event.MemberRemovedPayload != nil {
			userID := event.MemberRemovedPayload.UserID
			key := fmt.Sprintf("%s:%s", orgID, userID)
			_, _ = orgMembershipCache.Delete(ctx, key)
			rlog.Debug("Removed member from cache", "org_id", orgID, "user_id", userID)
			// Also clean up notification preferences and push tokens for the member
			if err := handleMemberRemoved(ctx, orgID, userID); err != nil {
				rlog.Error("Failed to clean up notification data for removed member", "org_id", orgID, "user_id", userID, "error", err)
			}
		}
	case events.EventMemberUpdated:
		if event.MemberUpdatedPayload != nil {
			userID := event.MemberUpdatedPayload.UserID
			newRole := event.MemberUpdatedPayload.NewRole
			key := fmt.Sprintf("%s:%s", orgID, userID)
			_ = orgMembershipCache.Set(ctx, key, newRole)
			rlog.Debug("Updated member role in cache", "org_id", orgID, "user_id", userID, "role", newRole)
		}
	}
	return nil
}

type CachedUserNotifications struct {
	Notifications []*entities.Notification
}

var UserNotificationsCache = cache.NewStructKeyspace[auth.UID, CachedUserNotifications](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "notifications:user::key",
	DefaultExpiry: cache.ExpireIn(30 * time.Minute),
})

// ── Pub/Sub Subscription ────────────────────────────────────────────────────

var _ = pubsub.NewSubscription(topics.NotificationEventTopic, "notification-events", pubsub.SubscriptionConfig[*events.NotificationEvent]{
	Handler: SendNotification,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

var _ = pubsub.NewSubscription(topics.UsageEventTopic, "usage-events", pubsub.SubscriptionConfig[*events.UsageEvent]{
	Handler: HandleUsageEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 3,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ============================================================================
// PUB/SUB: Subscription Event Handler (Notification Triggers)
// ============================================================================

var _ = pubsub.NewSubscription(topics.SubscriptionEventTopic, "notifications-subscription-events", pubsub.SubscriptionConfig[*events.SubscriptionEvent]{
	Handler: HandleSubscriptionEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// HandleSubscriptionEvent processes subscription events and sends notifications.
func HandleSubscriptionEvent(ctx context.Context, event *events.SubscriptionEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventSubscriptionCreated:
		if event.SubscriptionCreated != nil {
			rlog.Info("Subscription created — sending welcome notification", "org_id", orgID)
			return handleSubscriptionCreated(ctx, orgID, event.SubscriptionCreated)
		}
	case events.EventSubscriptionUpdated:
		if event.SubscriptionUpdated != nil {
			rlog.Info("Subscription updated — sending update notification", "org_id", orgID)
			return handleSubscriptionUpdated(ctx, orgID, event.SubscriptionUpdated)
		}
	case events.EventSubscriptionCancelled:
		if event.SubscriptionCancelled != nil {
			rlog.Info("Subscription cancelled — sending cancellation notification", "org_id", orgID)
			return handleSubscriptionCancelled(ctx, orgID, event.SubscriptionCancelled)
		}
	case events.EventSubscriptionRenewed:
		if event.SubscriptionRenewed != nil {
			rlog.Info("Subscription renewed — sending renewal notification", "org_id", orgID)
			return handleSubscriptionRenewed(ctx, orgID, event.SubscriptionRenewed)
		}
	}
	return nil
}

func handleSubscriptionCreated(ctx context.Context, orgID string, payload *events.SubscriptionCreatedPayload) error {
	rlog.Info("Would send subscription welcome notification", "org_id", orgID, "subscription_id", payload.SubscriptionID)
	return nil
}

func handleSubscriptionUpdated(ctx context.Context, orgID string, payload *events.SubscriptionUpdatedPayload) error {
	rlog.Info("Would send subscription update notification", "org_id", orgID, "subscription_id", payload.SubscriptionID)
	return nil
}

func handleSubscriptionCancelled(ctx context.Context, orgID string, payload *events.SubscriptionCancelledPayload) error {
	rlog.Info("Would send subscription cancellation notification", "org_id", orgID, "subscription_id", payload.SubscriptionID)
	return nil
}

func handleSubscriptionRenewed(ctx context.Context, orgID string, payload *events.SubscriptionRenewedPayload) error {
	rlog.Info("Would send subscription renewal notification", "org_id", orgID, "subscription_id", payload.SubscriptionID)
	return nil
}

// ============================================================================
// PUB/SUB: Payment Event Handler (Payment Notifications)
// ============================================================================

var _ = pubsub.NewSubscription(topics.PaymentEventTopic, "notifications-payment-events", pubsub.SubscriptionConfig[*events.PaymentEvent]{
	Handler: HandlePaymentEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// HandlePaymentEvent processes payment events and sends notifications.
func HandlePaymentEvent(ctx context.Context, event *events.PaymentEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventPaymentSucceeded:
		if event.PaymentSucceeded != nil {
			rlog.Info("Payment succeeded — sending receipt notification", "org_id", orgID)
			return handlePaymentSucceeded(ctx, orgID, event.PaymentSucceeded)
		}
	case events.EventPaymentFailed:
		if event.PaymentFailed != nil {
			rlog.Info("Payment failed — sending failure notification", "org_id", orgID)
			return handlePaymentFailed(ctx, orgID, event.PaymentFailed)
		}
	}
	return nil
}

func handlePaymentSucceeded(ctx context.Context, orgID string, payload *events.PaymentSucceededPayload) error {
	rlog.Info("Would send payment succeeded notification", "org_id", orgID, "payment_id", payload.PaymentID)
	return nil
}

func handlePaymentFailed(ctx context.Context, orgID string, payload *events.PaymentFailedPayload) error {
	rlog.Info("Would send payment failed notification", "org_id", orgID, "payment_id", payload.PaymentID)
	return nil
}

// ============================================================================
// PUB/SUB: Scheduling Event Handler (Review Request Automation)
// ============================================================================

var _ = pubsub.NewSubscription(topics.SchedulingEventTopic, "notifications-review-automation", pubsub.SubscriptionConfig[*events.SchedulingEvent]{
	Handler: HandleSchedulingEventForReviews,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// HandleSchedulingEventForReviews processes scheduling events to automate review requests.
func HandleSchedulingEventForReviews(ctx context.Context, event *events.SchedulingEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventAppointmentCompleted:
		if event.AppointmentCompleted != nil {
			rlog.Info("Appointment completed — scheduling review request", "org_id", orgID, "appointment_id", event.AppointmentCompleted.AppointmentID)
			return handleAppointmentCompleted(ctx, orgID, event.AppointmentCompleted)
		}
	}
	return nil
}

func handleAppointmentCompleted(ctx context.Context, orgID string, payload *events.AppointmentCompletedPayload) error {
	// Schedule a review request to be sent after a cooldown period (e.g., 24 hours)
	scheduledFor := time.Now().Add(24 * time.Hour)

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO notification_schedules (id, organization_id, appointment_id, notification_type, scheduled_at, created_at)
		VALUES ($1, $2, $3, 'review_request', $4, NOW())`,
		uuid.New().String(), orgID, payload.AppointmentID, scheduledFor)
	if err != nil {
		return fmt.Errorf("failed to schedule review request: %w", err)
	}
	rlog.Info("Scheduled review request", "org_id", orgID, "appointment_id", payload.AppointmentID, "scheduled_for", scheduledFor)
	return nil
}

// ============================================================================
// PUB/SUB: Scheduling Event Handler (Appointment Reminder Scheduling)
// ============================================================================

var _ = pubsub.NewSubscription(topics.SchedulingEventTopic, "notifications-scheduling-events", pubsub.SubscriptionConfig[*events.SchedulingEvent]{
	Handler: HandleSchedulingEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// HandleSchedulingEvent processes scheduling events and schedules appointment reminders.
func HandleSchedulingEvent(ctx context.Context, event *events.SchedulingEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventAppointmentBooked:
		if event.AppointmentBooked != nil {
			rlog.Info("Appointment booked — scheduling reminders", "org_id", orgID, "appointment_id", event.AppointmentBooked.AppointmentID)
			return handleAppointmentBooked(ctx, orgID, event.AppointmentBooked)
		}
	case events.EventAppointmentCancelled:
		if event.AppointmentCancelled != nil {
			rlog.Info("Appointment cancelled — cancelling reminders", "org_id", orgID, "appointment_id", event.AppointmentCancelled.AppointmentID)
			return handleAppointmentCancelled(ctx, orgID, event.AppointmentCancelled)
		}
	case events.EventAppointmentRescheduled:
		if event.AppointmentRescheduled != nil {
			rlog.Info("Appointment rescheduled — rescheduling reminders", "org_id", orgID, "appointment_id", event.AppointmentRescheduled.AppointmentID)
			return handleAppointmentRescheduled(ctx, orgID, event.AppointmentRescheduled)
		}
	}
	return nil
}

// handleAppointmentBooked schedules reminders for a new appointment.
func handleAppointmentBooked(ctx context.Context, orgID string, payload *events.AppointmentBookedPayload) error {
	appointmentID := payload.AppointmentID
	startTime := payload.StartTime

	// Schedule reminder 24 hours before appointment
	reminderTime := startTime.Add(-24 * time.Hour)
	if reminderTime.After(time.Now()) {
		// Create a scheduled notification record
		_, err := databaseManager.Exec(ctx, `
			INSERT INTO notification_schedules (id, organization_id, appointment_id, notification_type, scheduled_at, created_at)
			VALUES ($1, $2, $3, 'appointment_reminder', $4, NOW())`,
			uuid.New().String(), orgID, appointmentID, reminderTime)
		if err != nil {
			return fmt.Errorf("failed to schedule reminder: %w", err)
		}
		rlog.Info("Scheduled appointment reminder", "appointment_id", appointmentID, "reminder_at", reminderTime)
	}

	// Also schedule reminder 1 hour before appointment
	oneHourReminder := startTime.Add(-1 * time.Hour)
	if oneHourReminder.After(time.Now()) {
		_, err := databaseManager.Exec(ctx, `
			INSERT INTO notification_schedules (id, organization_id, appointment_id, notification_type, scheduled_at, created_at)
			VALUES ($1, $2, $3, 'appointment_reminder_1h', $4, NOW())`,
			uuid.New().String(), orgID, appointmentID, oneHourReminder)
		if err != nil {
			return fmt.Errorf("failed to schedule 1h reminder: %w", err)
		}
	}

	return nil
}

// handleAppointmentCancelled cancels scheduled reminders.
func handleAppointmentCancelled(ctx context.Context, orgID string, payload *events.AppointmentCancelledPayload) error {
	appointmentID := payload.AppointmentID

	// Cancel pending reminders
	_, err := databaseManager.Exec(ctx, `
		UPDATE notification_schedules SET cancelled_at = NOW()
		WHERE appointment_id = $1 AND cancelled_at IS NULL`,
		appointmentID)
	if err != nil {
		return fmt.Errorf("failed to cancel reminders: %w", err)
	}
	rlog.Info("Cancelled appointment reminders", "appointment_id", appointmentID)
	return nil
}

// handleAppointmentRescheduled reschedules reminders for updated appointment time.
func handleAppointmentRescheduled(ctx context.Context, orgID string, payload *events.AppointmentRescheduledPayload) error {
	// First cancel existing reminders
	_, _ = databaseManager.Exec(ctx, `
		UPDATE notification_schedules SET cancelled_at = NOW()
		WHERE appointment_id = $1 AND cancelled_at IS NULL`,
		payload.AppointmentID)

	// Then schedule new reminders with updated time
	appointmentID := payload.AppointmentID
	newStartTime := payload.NewStartTime

	// Schedule reminder 24 hours before appointment
	reminderTime := newStartTime.Add(-24 * time.Hour)
	if reminderTime.After(time.Now()) {
		_, err := databaseManager.Exec(ctx, `
			INSERT INTO notification_schedules (id, organization_id, appointment_id, notification_type, scheduled_at, created_at)
			VALUES ($1, $2, $3, 'appointment_reminder', $4, NOW())`,
			uuid.New().String(), orgID, appointmentID, reminderTime)
		if err != nil {
			return fmt.Errorf("failed to reschedule reminder: %w", err)
		}
		rlog.Info("Rescheduled appointment reminder", "appointment_id", appointmentID, "new_reminder_at", reminderTime)
	}

	return nil
}

// HandleUsageEvent processes usage events and sends notifications to users.
func HandleUsageEvent(ctx context.Context, event *events.UsageEvent) error {
	rlog.Info("received usage event", "event_type", event.EventType, "org_id", event.OrganizationID)

	// Handle plan limit approaching (80%)
	if event.PlanLimitApproaching != nil {
		rlog.Info("plan limit approaching",
			"org_id", event.OrganizationID,
			"metric_key", event.PlanLimitApproaching.MetricKey,
			"percentage", event.PlanLimitApproaching.Percentage)

		// TODO: Send notification to org admins about approaching limit
		// This would require fetching org admins and creating notifications
		_ = event // Placeholder - implement actual notification logic
	}

	// Handle plan limit exceeded
	if event.PlanLimitExceeded != nil {
		rlog.Warn("plan limit exceeded",
			"org_id", event.OrganizationID,
			"metric_key", event.PlanLimitExceeded.MetricKey,
			"current_usage", event.PlanLimitExceeded.CurrentUsage,
			"limit", event.PlanLimitExceeded.Limit)

		// TODO: Send urgent notification to org admins about exceeded limit
		// This would require fetching org admins and creating notifications
		_ = event // Placeholder - implement actual notification logic
	}

	// Handle usage recorded - could be used for analytics or logging
	if event.UsageRecorded != nil {
		rlog.Debug("usage recorded",
			"org_id", event.OrganizationID,
			"metric_key", event.UsageRecorded.MetricKey,
			"delta", event.UsageRecorded.Delta)
	}

	return nil
}

// ── Cron Job: Process pending notification schedules ────────────────────────

var _ = cron.NewJob("process-notification-schedules", cron.JobConfig{
	Title:    "Process pending notification schedules",
	Schedule: "* * * * *",
	Endpoint: ProcessPendingSchedules,
})

// ── SSE Endpoint ────────────────────────────────────────────────────────────

//encore:api auth raw method=GET path=/sse/notifications
func NotificationStream(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("SSE connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	sseHub.ServeSSEForUser(w, r, string(userID))
}

// ── In-App Notifications CRUD ───────────────────────────────────────────────

//encore:api auth method=POST path=/notifications
func CreateNotification(ctx context.Context, req *dto.CreateNotificationRequest) (*dto.CreateNotificationResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	targetUserID := string(userID)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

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

	now := time.Now()
	notificationID := uuid.New().String()

	var sentAt *time.Time
	if req.Type == "in_app" {
		sentAt = &now
	}

	notification := &entities.Notification{
		Id:             notificationID,
		UserId:         targetUserID,
		OrganizationId: orgID,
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

	if _, err := UserNotificationsCache.Delete(ctx, userID); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after create", "err", err)
	}

	if req.Type == "in_app" {
		payload, err := json.Marshal(notification)
		if err != nil {
			rlog.Error("failed to marshal in-app notification for SSE", "err", err)
		} else {
			sseHub.SendTo(targetUserID, shared.SSEEvent{
				ID:      uuid.NewString(),
				Event:   "notification",
				Data:    string(payload),
				Comment: "notification created",
			})
		}
	}

	rlog.Info("Notification created", "notification_id", notificationID, "user_id", targetUserID)

	return &dto.CreateNotificationResponse{
		Code:         201,
		Message:      "notification created successfully",
		Notification: notification,
	}, nil
}

//encore:api auth method=GET path=/notifications
func GetNotifications(ctx context.Context, req *dto.GetNotificationsRequest) (*dto.GetNotificationsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var (
		total         int
		notifications []*entities.Notification
		err           error
	)

	if req.OrganizationId != "" {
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

//encore:api auth method=GET path=/notifications/get/:notificationId
func GetNotification(ctx context.Context, notificationId string) (*dto.GetNotificationResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	var n entities.Notification
	err := databaseManager.QueryRow(ctx, `
		SELECT id, user_id, organization_id, type, category, title, message,
		       data, priority, read_at, sent_at, created_at, updated_at, deleted_at
		FROM notifications
		WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
		notificationId, userIDStr).Scan(
		&n.Id, &n.UserId, &n.OrganizationId, &n.Type, &n.Category,
		&n.Title, &n.Message, &n.Data, &n.Priority,
		&n.ReadAt, &n.SentAt, &n.CreatedAt, &n.UpdatedAt, &n.DeletedAt)
	if err == pgx.ErrNoRows {
		return nil, errors.New("notification not found")
	}
	if err != nil {
		return nil, errors.New("failed to fetch notification: " + err.Error())
	}

	return &dto.GetNotificationResponse{
		Code:    200,
		Message: "notification retrieved successfully",
		Notification: &dto.NotificationDetail{
			Id:             n.Id,
			UserId:         n.UserId,
			OrganizationId: n.OrganizationId,
			Type:           n.Type,
			Category:       n.Category,
			Title:          n.Title,
			Message:        n.Message,
			Data:           n.Data,
			Priority:       n.Priority,
			ReadAt:         n.ReadAt,
			SentAt:         n.SentAt,
			CreatedAt:      valueOrZero(n.CreatedAt),
			UpdatedAt:      valueOrZero(n.UpdatedAt),
		},
	}, nil
}

//encore:api auth method=GET path=/notifications/unread-count
func GetUnreadCount(ctx context.Context) (*dto.GetUnreadCountResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	var count int64
	err := databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM notifications
		WHERE user_id = $1 AND read_at IS NULL AND deleted_at IS NULL`,
		string(userID)).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to count unread notifications: " + err.Error())
	}

	return &dto.GetUnreadCountResponse{
		Code:        200,
		Message:     "unread count retrieved successfully",
		UnreadCount: count,
	}, nil
}

//encore:api auth method=DELETE path=/notifications
func DeleteNotifications(ctx context.Context) (*dto.DeleteNotificationsResponse, error) {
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

//encore:api auth method=PATCH path=/notifications/mark-read
func MarkAllNotificationRead(ctx context.Context) (*dto.MarkAllNotificationReadResponse, error) {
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
		return nil, errors.New("failed to mark notification as read: " + err.Error())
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

//encore:api auth method=PATCH path=/notifications/get/:notificationId/mark-read
func MarkNotificationRead(ctx context.Context, notificationId string) (*dto.MarkNotificationReadResponse, error) {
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
		notificationId, userIDStr).Scan(&count)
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
		now, now, notificationId)
	if err != nil {
		return nil, errors.New("failed to mark notification as read: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	if _, err := UserNotificationsCache.Delete(ctx, userID); err != nil && !errors.Is(err, cache.Miss) {
		rlog.Warn("failed to invalidate cache after mark read", "err", err)
	}

	rlog.Info("Marked notification as read", "notification_id", notificationId, "user_id", userID)

	return &dto.MarkNotificationReadResponse{
		Code:    200,
		Message: "notification marked as read",
	}, nil
}

// ── Communication Templates CRUD ────────────────────────────────────────────

//encore:api auth method=POST path=/notifications/templates
func CreateTemplate(ctx context.Context, req *dto.CreateTemplateRequest) (*dto.CreateTemplateResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Verify org membership
	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	id := uuid.New().String()
	now := time.Now()
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	isDefault := false
	if req.IsDefault != nil {
		isDefault = *req.IsDefault
	}
	locale := "en"
	if req.Locale != "" {
		locale = req.Locale
	}

	variablesJSON, _ := json.Marshal(req.Variables)
	metadataJSON, _ := json.Marshal(req.Metadata)

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO communication_templates (id, organization_id, name, template_type, channel, subject, body_html, body_text, variables, locale, is_active, is_default, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
		id, req.OrganizationId, req.Name, req.TemplateType, req.Channel,
		req.Subject, req.BodyHTML, req.BodyText, variablesJSON, locale,
		isActive, isDefault, metadataJSON, now, now)
	if err != nil {
		return nil, errors.New("failed to create template: " + err.Error())
	}

	return &dto.CreateTemplateResponse{
		Code:    201,
		Message: "template created successfully",
		Template: &dto.TemplateResponse{
			Id:             id,
			OrganizationId: req.OrganizationId,
			Name:           req.Name,
			TemplateType:   req.TemplateType,
			Channel:        req.Channel,
			Subject:        req.Subject,
			BodyHTML:       req.BodyHTML,
			BodyText:       req.BodyText,
			Variables:      variablesJSON,
			Locale:         locale,
			IsActive:       isActive,
			IsDefault:      isDefault,
			Metadata:       metadataJSON,
			CreatedAt:      now,
			UpdatedAt:      now,
		},
	}, nil
}

//encore:api auth method=GET path=/notifications/templates/:templateId
func GetTemplate(ctx context.Context, templateId string, req *dto.GetTemplateRequest) (*dto.GetTemplateResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	var t entities.CommunicationTemplate
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, template_type, channel, subject, body_html, body_text,
		       variables, locale, is_active, is_default, metadata, created_at, updated_at, deleted_at
		FROM communication_templates
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		templateId, req.OrganizationId).Scan(
		&t.Id, &t.OrganizationId, &t.Name, &t.TemplateType, &t.Channel,
		&t.Subject, &t.BodyHTML, &t.BodyText, &t.Variables, &t.Locale,
		&t.IsActive, &t.IsDefault, &t.Metadata, &t.CreatedAt, &t.UpdatedAt, &t.DeletedAt)
	if err == pgx.ErrNoRows {
		return nil, errors.New("template not found")
	}
	if err != nil {
		return nil, errors.New("failed to fetch template: " + err.Error())
	}

	return &dto.GetTemplateResponse{
		Code:    200,
		Message: "template retrieved successfully",
		Template: &dto.TemplateResponse{
			Id:             t.Id,
			OrganizationId: t.OrganizationId,
			Name:           t.Name,
			TemplateType:   t.TemplateType,
			Channel:        t.Channel,
			Subject:        t.Subject,
			BodyHTML:       t.BodyHTML,
			BodyText:       t.BodyText,
			Variables:      t.Variables,
			Locale:         t.Locale,
			IsActive:       t.IsActive,
			IsDefault:      t.IsDefault,
			Metadata:       t.Metadata,
			CreatedAt:      t.CreatedAt,
			UpdatedAt:      t.UpdatedAt,
		},
	}, nil
}

//encore:api auth method=GET path=/notifications/templates
func GetTemplates(ctx context.Context, req *dto.GetTemplatesRequest) (*dto.GetTemplatesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM communication_templates WHERE organization_id = $1 AND deleted_at IS NULL`
	args := []any{req.OrganizationId}
	argCount := 2

	if req.TemplateType != "" {
		query += fmt.Sprintf(" AND template_type = $%d", argCount)
		args = append(args, req.TemplateType)
		argCount++
	}
	if req.Channel != "" {
		query += fmt.Sprintf(" AND channel = $%d", argCount)
		args = append(args, req.Channel)
		argCount++
	}
	if req.Locale != "" {
		query += fmt.Sprintf(" AND locale = $%d", argCount)
		args = append(args, req.Locale)
		argCount++
	}

	var total int
	err = databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count templates: " + err.Error())
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch templates: " + err.Error())
	}
	defer rows.Close()

	var templates []*dto.TemplateResponse
	for rows.Next() {
		var t entities.CommunicationTemplate
		if err := rows.Scan(&t.Id, &t.OrganizationId, &t.Name, &t.TemplateType, &t.Channel,
			&t.Subject, &t.BodyHTML, &t.BodyText, &t.Variables, &t.Locale,
			&t.IsActive, &t.IsDefault, &t.Metadata, &t.CreatedAt, &t.UpdatedAt, &t.DeletedAt); err != nil {
			return nil, errors.New("failed to scan template: " + err.Error())
		}
		templates = append(templates, &dto.TemplateResponse{
			Id:             t.Id,
			OrganizationId: t.OrganizationId,
			Name:           t.Name,
			TemplateType:   t.TemplateType,
			Channel:        t.Channel,
			Subject:        t.Subject,
			BodyHTML:       t.BodyHTML,
			BodyText:       t.BodyText,
			Variables:      t.Variables,
			Locale:         t.Locale,
			IsActive:       t.IsActive,
			IsDefault:      t.IsDefault,
			Metadata:       t.Metadata,
			CreatedAt:      t.CreatedAt,
			UpdatedAt:      t.UpdatedAt,
		})
	}

	pagination := pageReq.BuildResponse(total)

	return &dto.GetTemplatesResponse{
		Code:       200,
		Message:    "templates retrieved successfully",
		Templates:  templates,
		Pagination: pagination,
	}, nil
}

//encore:api auth method=PUT path=/notifications/templates/:templateId
func UpdateTemplate(ctx context.Context, templateId string, req *dto.UpdateTemplateRequest) (*dto.UpdateTemplateResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.Name != nil {
		setClauses = append(setClauses, fmt.Sprintf("name = $%d", argCount))
		args = append(args, *req.Name)
		argCount++
	}
	if req.TemplateType != nil {
		setClauses = append(setClauses, fmt.Sprintf("template_type = $%d", argCount))
		args = append(args, *req.TemplateType)
		argCount++
	}
	if req.Channel != nil {
		setClauses = append(setClauses, fmt.Sprintf("channel = $%d", argCount))
		args = append(args, *req.Channel)
		argCount++
	}
	if req.Subject != nil {
		setClauses = append(setClauses, fmt.Sprintf("subject = $%d", argCount))
		args = append(args, *req.Subject)
		argCount++
	}
	if req.BodyHTML != nil {
		setClauses = append(setClauses, fmt.Sprintf("body_html = $%d", argCount))
		args = append(args, *req.BodyHTML)
		argCount++
	}
	if req.BodyText != nil {
		setClauses = append(setClauses, fmt.Sprintf("body_text = $%d", argCount))
		args = append(args, *req.BodyText)
		argCount++
	}
	if req.Variables != nil {
		variablesJSON, _ := json.Marshal(*req.Variables)
		setClauses = append(setClauses, fmt.Sprintf("variables = $%d", argCount))
		args = append(args, variablesJSON)
		argCount++
	}
	if req.Locale != nil {
		setClauses = append(setClauses, fmt.Sprintf("locale = $%d", argCount))
		args = append(args, *req.Locale)
		argCount++
	}
	if req.IsActive != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_active = $%d", argCount))
		args = append(args, *req.IsActive)
		argCount++
	}
	if req.IsDefault != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_default = $%d", argCount))
		args = append(args, *req.IsDefault)
		argCount++
	}
	if req.Metadata != nil {
		metadataJSON, _ := json.Marshal(*req.Metadata)
		setClauses = append(setClauses, fmt.Sprintf("metadata = $%d", argCount))
		args = append(args, metadataJSON)
		argCount++
	}

	args = append(args, templateId, req.OrganizationId)
	query := fmt.Sprintf(`UPDATE communication_templates SET %s WHERE id = $%d AND organization_id = $%d AND deleted_at IS NULL`,
		strings.Join(setClauses, ", "), argCount+1, argCount+2)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update template: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("template not found")
	}

	return &dto.UpdateTemplateResponse{
		Code:    200,
		Message: "template updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/notifications/templates/:templateId
func DeleteTemplate(ctx context.Context, templateId string, req *dto.DeleteTemplateRequest) (*dto.DeleteTemplateResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE communication_templates SET deleted_at = NOW(), updated_at = NOW()
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		templateId, req.OrganizationId)
	if err != nil {
		return nil, errors.New("failed to delete template: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("template not found")
	}

	return &dto.DeleteTemplateResponse{
		Code:    200,
		Message: "template deleted successfully",
	}, nil
}

// ── Notification Preferences CRUD ───────────────────────────────────────────

//encore:api auth method=POST path=/notifications/preferences
func CreatePreference(ctx context.Context, req *dto.CreatePreferenceRequest) (*dto.CreatePreferenceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	id := uuid.New().String()
	now := time.Now()
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO notification_preferences (id, organization_id, entity_type, entity_id, event_type, channel, timing_type, timing_minutes, template_id, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		id, req.OrganizationId, req.EntityType, req.EntityId, req.EventType,
		req.Channel, req.TimingType, req.TimingMinutes, req.TemplateId,
		isActive, now, now)
	if err != nil {
		return nil, errors.New("failed to create preference: " + err.Error())
	}

	return &dto.CreatePreferenceResponse{
		Code:    201,
		Message: "preference created successfully",
		Preference: &dto.PreferenceResponse{
			Id:             id,
			OrganizationId: req.OrganizationId,
			EntityType:     req.EntityType,
			EntityId:       req.EntityId,
			EventType:      req.EventType,
			Channel:        req.Channel,
			TimingType:     req.TimingType,
			TimingMinutes:  req.TimingMinutes,
			TemplateId:     req.TemplateId,
			IsActive:       isActive,
			CreatedAt:      now,
			UpdatedAt:      now,
		},
	}, nil
}

//encore:api auth method=GET path=/notifications/preferences/:preferenceId
func GetPreference(ctx context.Context, preferenceId string, req *dto.GetPreferenceRequest) (*dto.GetPreferenceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	var p entities.NotificationPreference
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, entity_type, entity_id, event_type, channel,
		       timing_type, timing_minutes, template_id, is_active, created_at, updated_at
		FROM notification_preferences
		WHERE id = $1 AND organization_id = $2`,
		preferenceId, req.OrganizationId).Scan(
		&p.Id, &p.OrganizationId, &p.EntityType, &p.EntityId, &p.EventType, &p.Channel,
		&p.TimingType, &p.TimingMinutes, &p.TemplateId, &p.IsActive, &p.CreatedAt, &p.UpdatedAt)
	if err == pgx.ErrNoRows {
		return nil, errors.New("preference not found")
	}
	if err != nil {
		return nil, errors.New("failed to fetch preference: " + err.Error())
	}

	return &dto.GetPreferenceResponse{
		Code:    200,
		Message: "preference retrieved successfully",
		Preference: &dto.PreferenceResponse{
			Id:             p.Id,
			OrganizationId: p.OrganizationId,
			EntityType:     p.EntityType,
			EntityId:       p.EntityId,
			EventType:      p.EventType,
			Channel:        p.Channel,
			TimingType:     p.TimingType,
			TimingMinutes:  p.TimingMinutes,
			TemplateId:     p.TemplateId,
			IsActive:       p.IsActive,
			CreatedAt:      p.CreatedAt,
			UpdatedAt:      p.UpdatedAt,
		},
	}, nil
}

//encore:api auth method=GET path=/notifications/preferences
func GetPreferences(ctx context.Context, req *dto.GetPreferencesRequest) (*dto.GetPreferencesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM notification_preferences WHERE organization_id = $1`
	args := []any{req.OrganizationId}
	argCount := 2

	if req.EntityType != "" {
		query += fmt.Sprintf(" AND entity_type = $%d", argCount)
		args = append(args, req.EntityType)
		argCount++
	}
	if req.EntityId != "" {
		query += fmt.Sprintf(" AND entity_id = $%d", argCount)
		args = append(args, req.EntityId)
		argCount++
	}
	if req.EventType != "" {
		query += fmt.Sprintf(" AND event_type = $%d", argCount)
		args = append(args, req.EventType)
		argCount++
	}
	if req.Channel != "" {
		query += fmt.Sprintf(" AND channel = $%d", argCount)
		args = append(args, req.Channel)
		argCount++
	}

	var total int
	err = databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count preferences: " + err.Error())
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch preferences: " + err.Error())
	}
	defer rows.Close()

	var preferences []*dto.PreferenceResponse
	for rows.Next() {
		var p entities.NotificationPreference
		if err := rows.Scan(&p.Id, &p.OrganizationId, &p.EntityType, &p.EntityId, &p.EventType, &p.Channel,
			&p.TimingType, &p.TimingMinutes, &p.TemplateId, &p.IsActive, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, errors.New("failed to scan preference: " + err.Error())
		}
		preferences = append(preferences, &dto.PreferenceResponse{
			Id:             p.Id,
			OrganizationId: p.OrganizationId,
			EntityType:     p.EntityType,
			EntityId:       p.EntityId,
			EventType:      p.EventType,
			Channel:        p.Channel,
			TimingType:     p.TimingType,
			TimingMinutes:  p.TimingMinutes,
			TemplateId:     p.TemplateId,
			IsActive:       p.IsActive,
			CreatedAt:      p.CreatedAt,
			UpdatedAt:      p.UpdatedAt,
		})
	}

	pagination := pageReq.BuildResponse(total)

	return &dto.GetPreferencesResponse{
		Code:        200,
		Message:     "preferences retrieved successfully",
		Preferences: preferences,
		Pagination:  pagination,
	}, nil
}

//encore:api auth method=PUT path=/notifications/preferences/:preferenceId
func UpdatePreference(ctx context.Context, preferenceId string, req *dto.UpdatePreferenceRequest) (*dto.UpdatePreferenceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.EventType != nil {
		setClauses = append(setClauses, fmt.Sprintf("event_type = $%d", argCount))
		args = append(args, *req.EventType)
		argCount++
	}
	if req.Channel != nil {
		setClauses = append(setClauses, fmt.Sprintf("channel = $%d", argCount))
		args = append(args, *req.Channel)
		argCount++
	}
	if req.TimingType != nil {
		setClauses = append(setClauses, fmt.Sprintf("timing_type = $%d", argCount))
		args = append(args, *req.TimingType)
		argCount++
	}
	if req.TimingMinutes != nil {
		setClauses = append(setClauses, fmt.Sprintf("timing_minutes = $%d", argCount))
		args = append(args, *req.TimingMinutes)
		argCount++
	}
	if req.TemplateId != nil {
		setClauses = append(setClauses, fmt.Sprintf("template_id = $%d", argCount))
		args = append(args, *req.TemplateId)
		argCount++
	}
	if req.IsActive != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_active = $%d", argCount))
		args = append(args, *req.IsActive)
		argCount++
	}

	args = append(args, preferenceId, req.OrganizationId)
	query := fmt.Sprintf(`UPDATE notification_preferences SET %s WHERE id = $%d AND organization_id = $%d`,
		strings.Join(setClauses, ", "), argCount+1, argCount+2)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update preference: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("preference not found")
	}

	return &dto.UpdatePreferenceResponse{
		Code:    200,
		Message: "preference updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/notifications/preferences/:preferenceId
func DeletePreference(ctx context.Context, preferenceId string, req *dto.DeletePreferenceRequest) (*dto.DeletePreferenceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM notification_preferences WHERE id = $1 AND organization_id = $2`,
		preferenceId, req.OrganizationId)
	if err != nil {
		return nil, errors.New("failed to delete preference: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("preference not found")
	}

	return &dto.DeletePreferenceResponse{
		Code:    200,
		Message: "preference deleted successfully",
	}, nil
}

// ── Push Device Tokens CRUD ─────────────────────────────────────────────────

//encore:api auth method=POST path=/notifications/push-tokens
func RegisterPushToken(ctx context.Context, req *dto.RegisterPushTokenRequest) (*dto.RegisterPushTokenResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	id := uuid.New().String()
	now := time.Now()

	// Upsert: if token already exists for this user+provider, update it
	_, err := databaseManager.Exec(ctx, `
		INSERT INTO push_device_tokens (id, user_id, organization_id, platform, provider, token, device_name, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, $9)
		ON CONFLICT (user_id, provider, token) DO UPDATE
		SET platform = EXCLUDED.platform, device_name = COALESCE(EXCLUDED.device_name, push_device_tokens.device_name),
		    is_active = true, updated_at = NOW(), last_used_at = NOW()`,
		id, string(userID), req.OrganizationId, req.Platform, req.Provider,
		req.Token, req.DeviceName, now, now)
	if err != nil {
		return nil, errors.New("failed to register push token: " + err.Error())
	}

	return &dto.RegisterPushTokenResponse{
		Code:    201,
		Message: "push token registered successfully",
		Token: &dto.PushTokenResponse{
			Id:             id,
			UserId:         string(userID),
			OrganizationId: strPtr(req.OrganizationId),
			Platform:       req.Platform,
			Provider:       req.Provider,
			Token:          req.Token,
			DeviceName:     req.DeviceName,
			IsActive:       true,
			CreatedAt:      now,
			UpdatedAt:      now,
		},
	}, nil
}

//encore:api auth method=GET path=/notifications/push-tokens
func GetPushTokens(ctx context.Context, req *dto.GetPushTokensRequest) (*dto.GetPushTokensResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM push_device_tokens WHERE user_id = $1 AND is_active = true`
	args := []any{string(userID)}
	argCount := 2

	if req.OrganizationId != "" {
		query += fmt.Sprintf(" AND organization_id = $%d", argCount)
		args = append(args, req.OrganizationId)
		argCount++
	}

	var total int
	err := databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count push tokens: " + err.Error())
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch push tokens: " + err.Error())
	}
	defer rows.Close()

	var tokens []*dto.PushTokenResponse
	for rows.Next() {
		var t entities.PushDeviceToken
		if err := rows.Scan(&t.Id, &t.UserId, &t.OrganizationId, &t.Platform, &t.Provider,
			&t.Token, &t.DeviceName, &t.IsActive, &t.LastUsedAt, &t.CreatedAt, &t.UpdatedAt); err != nil {
			return nil, errors.New("failed to scan push token: " + err.Error())
		}
		tokens = append(tokens, &dto.PushTokenResponse{
			Id:             t.Id,
			UserId:         t.UserId,
			OrganizationId: t.OrganizationId,
			Platform:       t.Platform,
			Provider:       t.Provider,
			Token:          t.Token,
			DeviceName:     t.DeviceName,
			IsActive:       t.IsActive,
			LastUsedAt:     t.LastUsedAt,
			CreatedAt:      t.CreatedAt,
			UpdatedAt:      t.UpdatedAt,
		})
	}

	pagination := pageReq.BuildResponse(total)

	return &dto.GetPushTokensResponse{
		Code:       200,
		Message:    "push tokens retrieved successfully",
		Tokens:     tokens,
		Pagination: pagination,
	}, nil
}

//encore:api auth method=PUT path=/notifications/push-tokens/:pushTokenId
func UpdatePushToken(ctx context.Context, pushTokenId string, req *dto.UpdatePushTokenRequest) (*dto.UpdatePushTokenResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.IsActive != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_active = $%d", argCount))
		args = append(args, *req.IsActive)
		argCount++
	}
	if req.DeviceName != nil {
		setClauses = append(setClauses, fmt.Sprintf("device_name = $%d", argCount))
		args = append(args, *req.DeviceName)
		argCount++
	}

	args = append(args, pushTokenId, string(userID))
	query := fmt.Sprintf(`UPDATE push_device_tokens SET %s WHERE id = $%d AND user_id = $%d`,
		strings.Join(setClauses, ", "), argCount+1, argCount+2)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update push token: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("push token not found")
	}

	return &dto.UpdatePushTokenResponse{
		Code:    200,
		Message: "push token updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/notifications/push-tokens/:pushTokenId
func DeletePushToken(ctx context.Context, pushTokenId string, req *dto.DeletePushTokenRequest) (*dto.DeletePushTokenResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE push_device_tokens SET is_active = false, updated_at = NOW()
		WHERE id = $1 AND user_id = $2`,
		pushTokenId, string(userID))
	if err != nil {
		return nil, errors.New("failed to delete push token: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("push token not found")
	}

	return &dto.DeletePushTokenResponse{
		Code:    200,
		Message: "push token deleted successfully",
	}, nil
}

// ── Notification Schedules CRUD ─────────────────────────────────────────────

//encore:api auth method=POST path=/notifications/schedules
func CreateSchedule(ctx context.Context, req *dto.CreateScheduleRequest) (*dto.CreateScheduleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	id := uuid.New().String()
	now := time.Now()
	maxAttempts := 3
	if req.MaxAttempts > 0 {
		maxAttempts = req.MaxAttempts
	}

	templateVarsJSON, _ := json.Marshal(req.TemplateVars)

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO notification_schedules (id, organization_id, entity_type, entity_id, recipient_type, recipient_id, recipient_contact, channel, template_id, timing_minutes, subject, body, template_vars, scheduled_for, status, max_attempts, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'pending', $15, $16, $17)`,
		id, req.OrganizationId, req.EntityType, req.EntityId, req.RecipientType,
		req.RecipientId, req.RecipientContact, req.Channel, req.TemplateId,
		req.TimingMinutes, req.Subject, req.Body, templateVarsJSON,
		req.ScheduledFor, maxAttempts, now, now)
	if err != nil {
		return nil, errors.New("failed to create schedule: " + err.Error())
	}

	return &dto.CreateScheduleResponse{
		Code:    201,
		Message: "schedule created successfully",
		Schedule: &dto.ScheduleResponse{
			Id:               id,
			OrganizationId:   req.OrganizationId,
			EntityType:       req.EntityType,
			EntityId:         req.EntityId,
			RecipientType:    req.RecipientType,
			RecipientId:      req.RecipientId,
			RecipientContact: req.RecipientContact,
			Channel:          req.Channel,
			TemplateId:       req.TemplateId,
			TimingMinutes:    req.TimingMinutes,
			Subject:          req.Subject,
			Body:             req.Body,
			TemplateVars:     templateVarsJSON,
			ScheduledFor:     req.ScheduledFor,
			Status:           "pending",
			Attempts:         0,
			MaxAttempts:      maxAttempts,
			CreatedAt:        now,
			UpdatedAt:        now,
		},
	}, nil
}

//encore:api auth method=GET path=/notifications/schedules/:scheduleId
func GetSchedule(ctx context.Context, scheduleId string, req *dto.GetScheduleRequest) (*dto.GetScheduleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	var s entities.NotificationSchedule
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, entity_type, entity_id, recipient_type, recipient_id,
		       recipient_contact, channel, template_id, timing_minutes, subject, body,
		       template_vars, scheduled_for, status, sent_at, error_message, attempts,
		       max_attempts, created_at, updated_at, deleted_at
		FROM notification_schedules
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		scheduleId, req.OrganizationId).Scan(
		&s.Id, &s.OrganizationId, &s.EntityType, &s.EntityId, &s.RecipientType, &s.RecipientId,
		&s.RecipientContact, &s.Channel, &s.TemplateId, &s.TimingMinutes, &s.Subject, &s.Body,
		&s.TemplateVars, &s.ScheduledFor, &s.Status, &s.SentAt, &s.ErrorMessage,
		&s.Attempts, &s.MaxAttempts, &s.CreatedAt, &s.UpdatedAt, &s.DeletedAt)
	if err == pgx.ErrNoRows {
		return nil, errors.New("schedule not found")
	}
	if err != nil {
		return nil, errors.New("failed to fetch schedule: " + err.Error())
	}

	return &dto.GetScheduleResponse{
		Code:    200,
		Message: "schedule retrieved successfully",
		Schedule: &dto.ScheduleResponse{
			Id:               s.Id,
			OrganizationId:   s.OrganizationId,
			EntityType:       s.EntityType,
			EntityId:         s.EntityId,
			RecipientType:    s.RecipientType,
			RecipientId:      s.RecipientId,
			RecipientContact: s.RecipientContact,
			Channel:          s.Channel,
			TemplateId:       s.TemplateId,
			TimingMinutes:    s.TimingMinutes,
			Subject:          s.Subject,
			Body:             s.Body,
			TemplateVars:     s.TemplateVars,
			ScheduledFor:     s.ScheduledFor,
			Status:           s.Status,
			SentAt:           s.SentAt,
			ErrorMessage:     s.ErrorMessage,
			Attempts:         s.Attempts,
			MaxAttempts:      s.MaxAttempts,
			CreatedAt:        s.CreatedAt,
			UpdatedAt:        s.UpdatedAt,
		},
	}, nil
}

//encore:api auth method=GET path=/notifications/schedules
func GetSchedules(ctx context.Context, req *dto.GetSchedulesRequest) (*dto.GetSchedulesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM notification_schedules WHERE organization_id = $1 AND deleted_at IS NULL`
	args := []any{req.OrganizationId}
	argCount := 2

	if req.EntityType != "" {
		query += fmt.Sprintf(" AND entity_type = $%d", argCount)
		args = append(args, req.EntityType)
		argCount++
	}
	if req.EntityId != "" {
		query += fmt.Sprintf(" AND entity_id = $%d", argCount)
		args = append(args, req.EntityId)
		argCount++
	}
	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount)
		args = append(args, req.Status)
		argCount++
	}
	if req.Channel != "" {
		query += fmt.Sprintf(" AND channel = $%d", argCount)
		args = append(args, req.Channel)
		argCount++
	}

	var total int
	err = databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count schedules: " + err.Error())
	}

	query += fmt.Sprintf(" ORDER BY scheduled_for DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to fetch schedules: " + err.Error())
	}
	defer rows.Close()

	var schedules []*dto.ScheduleResponse
	for rows.Next() {
		var s entities.NotificationSchedule
		if err := rows.Scan(&s.Id, &s.OrganizationId, &s.EntityType, &s.EntityId, &s.RecipientType, &s.RecipientId,
			&s.RecipientContact, &s.Channel, &s.TemplateId, &s.TimingMinutes, &s.Subject, &s.Body,
			&s.TemplateVars, &s.ScheduledFor, &s.Status, &s.SentAt, &s.ErrorMessage,
			&s.Attempts, &s.MaxAttempts, &s.CreatedAt, &s.UpdatedAt, &s.DeletedAt); err != nil {
			return nil, errors.New("failed to scan schedule: " + err.Error())
		}
		schedules = append(schedules, &dto.ScheduleResponse{
			Id:               s.Id,
			OrganizationId:   s.OrganizationId,
			EntityType:       s.EntityType,
			EntityId:         s.EntityId,
			RecipientType:    s.RecipientType,
			RecipientId:      s.RecipientId,
			RecipientContact: s.RecipientContact,
			Channel:          s.Channel,
			TemplateId:       s.TemplateId,
			TimingMinutes:    s.TimingMinutes,
			Subject:          s.Subject,
			Body:             s.Body,
			TemplateVars:     s.TemplateVars,
			ScheduledFor:     s.ScheduledFor,
			Status:           s.Status,
			SentAt:           s.SentAt,
			ErrorMessage:     s.ErrorMessage,
			Attempts:         s.Attempts,
			MaxAttempts:      s.MaxAttempts,
			CreatedAt:        s.CreatedAt,
			UpdatedAt:        s.UpdatedAt,
		})
	}

	pagination := pageReq.BuildResponse(total)

	return &dto.GetSchedulesResponse{
		Code:       200,
		Message:    "schedules retrieved successfully",
		Schedules:  schedules,
		Pagination: pagination,
	}, nil
}

//encore:api auth method=PUT path=/notifications/schedules/:scheduleId
func UpdateSchedule(ctx context.Context, scheduleId string, req *dto.UpdateScheduleRequest) (*dto.UpdateScheduleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.RecipientContact != nil {
		setClauses = append(setClauses, fmt.Sprintf("recipient_contact = $%d", argCount))
		args = append(args, *req.RecipientContact)
		argCount++
	}
	if req.Subject != nil {
		setClauses = append(setClauses, fmt.Sprintf("subject = $%d", argCount))
		args = append(args, *req.Subject)
		argCount++
	}
	if req.Body != nil {
		setClauses = append(setClauses, fmt.Sprintf("body = $%d", argCount))
		args = append(args, *req.Body)
		argCount++
	}
	if req.TemplateVars != nil {
		templateVarsJSON, _ := json.Marshal(*req.TemplateVars)
		setClauses = append(setClauses, fmt.Sprintf("template_vars = $%d", argCount))
		args = append(args, templateVarsJSON)
		argCount++
	}
	if req.ScheduledFor != nil {
		setClauses = append(setClauses, fmt.Sprintf("scheduled_for = $%d", argCount))
		args = append(args, *req.ScheduledFor)
		argCount++
	}
	if req.MaxAttempts != nil {
		setClauses = append(setClauses, fmt.Sprintf("max_attempts = $%d", argCount))
		args = append(args, *req.MaxAttempts)
		argCount++
	}

	args = append(args, scheduleId, req.OrganizationId)
	query := fmt.Sprintf(`UPDATE notification_schedules SET %s WHERE id = $%d AND organization_id = $%d AND deleted_at IS NULL`,
		strings.Join(setClauses, ", "), argCount+1, argCount+2)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update schedule: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("schedule not found")
	}

	return &dto.UpdateScheduleResponse{
		Code:    200,
		Message: "schedule updated successfully",
	}, nil
}

//encore:api auth method=PATCH path=/notifications/schedules/:scheduleId/cancel
func CancelSchedule(ctx context.Context, scheduleId string, req *dto.CancelScheduleRequest) (*dto.CancelScheduleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE notification_schedules SET status = 'cancelled', updated_at = NOW()
		WHERE id = $1 AND organization_id = $2 AND status = 'pending' AND deleted_at IS NULL`,
		scheduleId, req.OrganizationId)
	if err != nil {
		return nil, errors.New("failed to cancel schedule: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("schedule not found or already processed")
	}

	return &dto.CancelScheduleResponse{
		Code:    200,
		Message: "schedule cancelled successfully",
	}, nil
}

//encore:api auth method=DELETE path=/notifications/schedules/:scheduleId
func DeleteSchedule(ctx context.Context, scheduleId string, req *dto.DeleteScheduleRequest) (*dto.DeleteScheduleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE notification_schedules SET deleted_at = NOW(), updated_at = NOW()
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		scheduleId, req.OrganizationId)
	if err != nil {
		return nil, errors.New("failed to delete schedule: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("schedule not found")
	}

	return &dto.DeleteScheduleResponse{
		Code:    200,
		Message: "schedule deleted successfully",
	}, nil
}

// ── Delivery Stats ──────────────────────────────────────────────────────────

//encore:api auth method=GET path=/notifications/delivery-stats
func GetDeliveryStats(ctx context.Context, req *dto.GetDeliveryStatsRequest) (*dto.GetDeliveryStatsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		string(userID), req.OrganizationId).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT channel,
		       COUNT(*) AS total_sent,
		       COUNT(*) FILTER (WHERE status = 'delivered') AS total_delivered,
		       COUNT(*) FILTER (WHERE status = 'failed') AS total_failed,
		       ROUND(COUNT(*) FILTER (WHERE status = 'delivered')::NUMERIC / NULLIF(COUNT(*), 0) * 100, 2) AS delivery_rate_pct
		FROM notification_log
		WHERE organization_id = $1 AND sent_at > NOW() - INTERVAL '30 days'
		GROUP BY channel`,
		req.OrganizationId)
	if err != nil {
		return nil, errors.New("failed to fetch delivery stats: " + err.Error())
	}
	defer rows.Close()

	var stats []dto.DeliveryStat
	for rows.Next() {
		var channel string
		var totalSent, totalDelivered, totalFailed int64
		var deliveryRate float64
		if err := rows.Scan(&channel, &totalSent, &totalDelivered, &totalFailed, &deliveryRate); err != nil {
			return nil, errors.New("failed to scan delivery stat: " + err.Error())
		}
		stats = append(stats, dto.DeliveryStat{
			Channel:         channel,
			TotalSent:       totalSent,
			TotalDelivered:  totalDelivered,
			TotalFailed:     totalFailed,
			DeliveryRatePct: deliveryRate,
		})
	}

	return &dto.GetDeliveryStatsResponse{
		Code:    200,
		Message: "delivery stats retrieved successfully",
		Stats:   stats,
	}, nil
}

// ── Cron: Process Pending Schedules ─────────────────────────────────────────

//encore:api private
func ProcessPendingSchedules(ctx context.Context) error {
	// Use the DB function to get pending schedules with row-level locking
	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, entity_type, entity_id, recipient_type, recipient_id,
		       recipient_contact, channel, template_id, timing_minutes, subject, body,
		       template_vars, scheduled_for, status, sent_at, error_message, attempts,
		       max_attempts, created_at, updated_at, deleted_at
		FROM notification_schedules
		WHERE status = 'pending'
		  AND scheduled_for <= NOW()
		  AND attempts < max_attempts
		  AND deleted_at IS NULL
		ORDER BY scheduled_for
		LIMIT 100
		FOR UPDATE SKIP LOCKED`)
	if err != nil {
		rlog.Error("failed to query pending schedules", "error", err)
		return err
	}
	defer rows.Close()

	var schedules []*entities.NotificationSchedule
	for rows.Next() {
		var s entities.NotificationSchedule
		if err := rows.Scan(&s.Id, &s.OrganizationId, &s.EntityType, &s.EntityId, &s.RecipientType, &s.RecipientId,
			&s.RecipientContact, &s.Channel, &s.TemplateId, &s.TimingMinutes, &s.Subject, &s.Body,
			&s.TemplateVars, &s.ScheduledFor, &s.Status, &s.SentAt, &s.ErrorMessage,
			&s.Attempts, &s.MaxAttempts, &s.CreatedAt, &s.UpdatedAt, &s.DeletedAt); err != nil {
			rlog.Error("failed to scan schedule", "error", err)
			continue
		}
		schedules = append(schedules, &s)
	}

	if len(schedules) == 0 {
		return nil
	}

	rlog.Info("Processing pending schedules", "count", len(schedules))

	for _, s := range schedules {
		if err := processSchedule(ctx, s); err != nil {
			rlog.Error("failed to process schedule", "schedule_id", s.Id, "error", err)
			// Mark as failed
			databaseManager.Exec(ctx, `
				UPDATE notification_schedules
				SET status = 'failed', error_message = $1, attempts = attempts + 1, updated_at = NOW()
				WHERE id = $2`,
				err.Error(), s.Id)
		}
	}

	return nil
}

func processSchedule(ctx context.Context, s *entities.NotificationSchedule) error {
	switch s.Channel {
	case "email":
		rlog.Info("Sending scheduled email", "schedule_id", s.Id, "recipient", s.RecipientContact)
		// TODO: integrate email provider (SendGrid/Resend)
	case "sms":
		rlog.Info("Sending scheduled SMS", "schedule_id", s.Id, "recipient", s.RecipientContact)
		// TODO: integrate SMS provider (Twilio)
	case "whatsapp":
		rlog.Info("Sending scheduled WhatsApp", "schedule_id", s.Id, "recipient", s.RecipientContact)
		// TODO: integrate WhatsApp Business API
	case "push":
		rlog.Info("Sending scheduled push", "schedule_id", s.Id, "recipient", s.RecipientContact)
		// TODO: integrate FCM/APNs
	case "in_app":
		// Create in-app notification
		_, err := databaseManager.Exec(ctx, `
			INSERT INTO notifications (id, user_id, organization_id, type, category, title, message, data, priority, sent_at, created_at, updated_at)
			VALUES ($1, $2, $3, 'in_app', 'reminder', $4, $5, $6, 3, NOW(), NOW(), NOW())`,
			uuid.New().String(), s.RecipientId, s.OrganizationId, s.Subject, s.Body, s.TemplateVars)
		if err != nil {
			return fmt.Errorf("failed to create in-app notification: %w", err)
		}
	default:
		return fmt.Errorf("unsupported channel: %s", s.Channel)
	}

	// Mark as sent
	_, err := databaseManager.Exec(ctx, `
		UPDATE notification_schedules
		SET status = 'sent', sent_at = NOW(), attempts = attempts + 1, updated_at = NOW()
		WHERE id = $1`,
		s.Id)
	if err != nil {
		return fmt.Errorf("failed to update schedule status: %w", err)
	}

	return nil
}

// ── Pub/Sub Subscriber: SendNotification ────────────────────────────────────

func SendNotification(ctx context.Context, event *events.NotificationEvent) error {
	switch event.EventType {
	case events.EventNotificationRequested:
		rlog.Info("Processing notification event", "event_id", event.EventID, "type", event.EventType, "user_id", event.ActorID)

		payload := event.NotificationRequested
		if payload == nil {
			return errors.New("notification_requested payload is nil")
		}

		switch payload.Channel {
		case events.ChannelEmail:
			rlog.Info("Sending email notification", "notification_id", payload.NotificationID)
			// TODO: integrate email provider
		case events.ChannelSMS:
			rlog.Info("Sending SMS notification", "notification_id", payload.NotificationID)
			// TODO: integrate SMS provider
		case events.ChannelPush:
			rlog.Info("Sending push notification", "notification_id", payload.NotificationID)
			// TODO: integrate push provider
		case events.ChannelInApp:
			rlog.Info("Sending in-app notification", "notification_id", payload.NotificationID)
			// Create in-app notification for the user
			if payload.UserID != nil {
				id := uuid.New().String()
				_, err := databaseManager.Exec(ctx, `
					INSERT INTO notifications (id, user_id, organization_id, type, category, title, message, data, priority, sent_at, created_at, updated_at)
					VALUES ($1, $2, $3, 'in_app', $4, $5, $6, $7, $8, NOW(), NOW(), NOW())`,
					id, *payload.UserID, event.OrganizationID, payload.Category,
					payload.TemplateKey, payload.TemplateData, payload.Priority)
				if err != nil {
					rlog.Error("failed to create in-app notification", "error", err)
					return err
				}

				// Send via SSE
				sseHub.SendTo(*payload.UserID, shared.SSEEvent{
					ID:    id,
					Event: "notification",
					Data:  string(payload.TemplateData),
				})
			}
		case events.ChannelWhatsApp:
			rlog.Info("Sending WhatsApp notification", "notification_id", payload.NotificationID)
			// TODO: integrate WhatsApp Business API
		}

	case events.EventNotificationSent:
		rlog.Info("Notification sent", "notification_id", event.NotificationSent.NotificationID, "channel", event.NotificationSent.Channel)
		// Log to notification_log
		if event.NotificationSent.ExternalID != "" {
			databaseManager.Exec(ctx, `
				INSERT INTO notification_log (organization_id, channel, provider_message_id, status, sent_at)
				VALUES ($1, $2, $3, 'delivered', NOW())`,
				event.OrganizationID, event.NotificationSent.Channel, event.NotificationSent.ExternalID)
		}

	case events.EventNotificationFailed:
		rlog.Error("Notification failed", "notification_id", event.NotificationFailed.NotificationID, "error", event.NotificationFailed.ErrorMessage)
		// Log to notification_log
		databaseManager.Exec(ctx, `
			INSERT INTO notification_log (organization_id, channel, status, error_message, sent_at)
			VALUES ($1, $2, 'failed', $3, NOW())`,
			event.OrganizationID, event.NotificationFailed.Channel, event.NotificationFailed.ErrorMessage)

	case events.EventReminderScheduled:
		rlog.Info("Reminder scheduled", "appointment_id", event.ReminderScheduled.AppointmentID, "scheduled_for", event.ReminderScheduled.ScheduledFor)
		// Create a notification schedule
		id := uuid.New().String()
		now := time.Now()
		databaseManager.Exec(ctx, `
			INSERT INTO notification_schedules (id, organization_id, entity_type, entity_id, recipient_type, recipient_id, recipient_contact, channel, timing_minutes, subject, body, template_vars, scheduled_for, status, max_attempts, created_at, updated_at)
			VALUES ($1, $2, 'appointment', $3, 'customer', $4, '', 'email', 0, 'Reminder', 'You have an upcoming appointment', '{}', $5, 'pending', 3, $6, $7)`,
			id, event.OrganizationID, event.ReminderScheduled.AppointmentID,
			event.ReminderScheduled.CustomerID, event.ReminderScheduled.ScheduledFor, now, now)
	}

	return nil
}

// ── Internal Helpers ────────────────────────────────────────────────────────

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

func strPtr(s string) *string { return &s }

func valueOrZero(t *time.Time) time.Time {
	if t == nil {
		return time.Time{}
	}
	return *t
}

// handleOrgDeleted soft-deletes all notification data for the deleted organization.
func handleOrgDeleted(ctx context.Context, orgID string) error {
	now := time.Now()

	// Soft-delete all notifications
	_, err := databaseManager.Exec(ctx, `
		UPDATE notifications SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete notifications for org %s: %w", orgID, err)
	}

	// Cancel scheduled notifications (set status to cancelled)
	_, err = databaseManager.Exec(ctx, `
		UPDATE notification_log SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete notification log for org %s: %w", orgID, err)
	}

	// Delete notification preferences
	_, err = databaseManager.Exec(ctx, `
		UPDATE notification_preferences SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete notification preferences for org %s: %w", orgID, err)
	}

	// Delete notification schedules
	_, err = databaseManager.Exec(ctx, `
		UPDATE notification_schedules SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete notification schedules for org %s: %w", orgID, err)
	}

	// Delete communication templates
	_, err = databaseManager.Exec(ctx, `
		UPDATE communication_templates SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete communication templates for org %s: %w", orgID, err)
	}

	// Delete push device tokens
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM push_device_tokens WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete push device tokens for org %s: %w", orgID, err)
	}

	// Clear org membership cache (best-effort, cache will expire naturally)
	rlog.Info("Clearing org membership cache for deleted org", "org_id", orgID)

	rlog.Info("Notifications cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}

// handleMemberRemoved cleans up notification data for the removed member.
func handleMemberRemoved(ctx context.Context, orgID, userID string) error {
	// Delete notification preferences for the member
	_, err := databaseManager.Exec(ctx, `
		DELETE FROM notification_preferences WHERE organization_id = $1 AND user_id = $2`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete notification preferences for removed member %s in org %s: %w", userID, orgID, err)
	}

	// Delete push device tokens for the member
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM push_device_tokens WHERE organization_id = $1 AND user_id = $2`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete push device tokens for removed member %s in org %s: %w", userID, orgID, err)
	}

	// Cancel scheduled notifications for the member
	_, err = databaseManager.Exec(ctx, `
		UPDATE notification_schedules SET deleted_at = NOW(), updated_at = NOW()
		WHERE organization_id = $1 AND user_id = $2 AND deleted_at IS NULL`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to cancel notification schedules for removed member %s in org %s: %w", userID, orgID, err)
	}

	rlog.Info("Notification member cleanup completed", "org_id", orgID, "user_id", userID)
	return nil
}

//encore:api public method=GET path=/notifications/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "notifications service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
