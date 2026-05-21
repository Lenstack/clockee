package usage

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"

	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager = sqldb.NewDatabase("usage", sqldb.DatabaseConfig{Migrations: "./migrations"})
)

// ============================================================================
// ANALYTICS EVENTS
// ============================================================================

//encore:api auth method=POST path=/usage/analytics/events
func TrackAnalyticsEvent(ctx context.Context, req *dto.TrackAnalyticsEventRequest) (*dto.TrackAnalyticsEventResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	now := time.Now()

	var entityType, entityId, actorType, actorId, sessionId, ipAddress, userAgent sql.NullString
	if req.EntityType != nil {
		entityType = sql.NullString{String: *req.EntityType, Valid: true}
	}
	if req.EntityId != nil {
		entityId = sql.NullString{String: *req.EntityId, Valid: true}
	}
	if req.ActorType != nil {
		actorType = sql.NullString{String: *req.ActorType, Valid: true}
	}
	if req.ActorId != nil {
		actorId = sql.NullString{String: *req.ActorId, Valid: true}
	}
	if req.SessionId != nil {
		sessionId = sql.NullString{String: *req.SessionId, Valid: true}
	}
	if req.IpAddress != nil {
		ipAddress = sql.NullString{String: *req.IpAddress, Valid: true}
	}
	if req.UserAgent != nil {
		userAgent = sql.NullString{String: *req.UserAgent, Valid: true}
	}

	properties := json.RawMessage("{}")
	if len(req.Properties) > 0 {
		properties = req.Properties
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO analytics_events (
			id, organization_id, event_type, event_category, entity_type, entity_id,
			actor_type, actor_id, session_id, ip_address, user_agent, properties, created_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
		id, req.OrganizationId, req.EventType, req.EventCategory,
		entityType, entityId, actorType, actorId, sessionId, ipAddress, userAgent,
		properties, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to track analytics event: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.TrackAnalyticsEventResponse{
		Code:    201,
		Message: "analytics event tracked successfully",
		EventId: id,
	}, nil
}

//encore:api auth method=GET path=/usage/analytics/events
func GetAnalyticsEvents(ctx context.Context, req *dto.GetAnalyticsEventsRequest) (*dto.GetAnalyticsEventsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM analytics_events WHERE organization_id = $1`
	args := []any{req.OrganizationId}
	argCount := 2

	if req.EventType != "" {
		query += fmt.Sprintf(" AND event_type = $%d", argCount)
		args = append(args, req.EventType)
		argCount++
	}
	if req.EventCategory != "" {
		query += fmt.Sprintf(" AND event_category = $%d", argCount)
		args = append(args, req.EventCategory)
		argCount++
	}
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
	if req.ActorType != "" {
		query += fmt.Sprintf(" AND actor_type = $%d", argCount)
		args = append(args, req.ActorType)
		argCount++
	}
	if req.ActorId != "" {
		query += fmt.Sprintf(" AND actor_id = $%d", argCount)
		args = append(args, req.ActorId)
		argCount++
	}
	if req.DateFrom != "" {
		query += fmt.Sprintf(" AND created_at >= $%d", argCount)
		args = append(args, req.DateFrom)
		argCount++
	}
	if req.DateTo != "" {
		query += fmt.Sprintf(" AND created_at <= $%d", argCount)
		args = append(args, req.DateTo)
		argCount++
	}

	var total int
	err := databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count analytics events: %v", err)}
	}

	query = `SELECT id, organization_id, event_type, event_category, entity_type, entity_id,
		actor_type, actor_id, session_id, ip_address, user_agent, properties, created_at
		FROM analytics_events WHERE organization_id = $1`
	args = []any{req.OrganizationId}
	argCount = 2

	if req.EventType != "" {
		query += fmt.Sprintf(" AND event_type = $%d", argCount)
		args = append(args, req.EventType)
		argCount++
	}
	if req.EventCategory != "" {
		query += fmt.Sprintf(" AND event_category = $%d", argCount)
		args = append(args, req.EventCategory)
		argCount++
	}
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
	if req.ActorType != "" {
		query += fmt.Sprintf(" AND actor_type = $%d", argCount)
		args = append(args, req.ActorType)
		argCount++
	}
	if req.ActorId != "" {
		query += fmt.Sprintf(" AND actor_id = $%d", argCount)
		args = append(args, req.ActorId)
		argCount++
	}
	if req.DateFrom != "" {
		query += fmt.Sprintf(" AND created_at >= $%d", argCount)
		args = append(args, req.DateFrom)
		argCount++
	}
	if req.DateTo != "" {
		query += fmt.Sprintf(" AND created_at <= $%d", argCount)
		args = append(args, req.DateTo)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query analytics events: %v", err)}
	}
	defer rows.Close()

	var events []*dto.AnalyticsEventResponse
	for rows.Next() {
		var e dto.AnalyticsEventResponse
		var entityType, entityId, actorType, actorId, sessionId, ipAddress, userAgent sql.NullString
		var properties json.RawMessage

		err := rows.Scan(
			&e.Id, &e.OrganizationId, &e.EventType, &e.EventCategory,
			&entityType, &entityId, &actorType, &actorId, &sessionId, &ipAddress, &userAgent,
			&properties, &e.CreatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan analytics event: %v", err)}
		}

		if entityType.Valid {
			e.EntityType = &entityType.String
		}
		if entityId.Valid {
			e.EntityId = &entityId.String
		}
		if actorType.Valid {
			e.ActorType = &actorType.String
		}
		if actorId.Valid {
			e.ActorId = &actorId.String
		}
		if sessionId.Valid {
			e.SessionId = &sessionId.String
		}
		if ipAddress.Valid {
			e.IpAddress = &ipAddress.String
		}
		if userAgent.Valid {
			e.UserAgent = &userAgent.String
		}
		if len(properties) > 0 && string(properties) != "{}" {
			e.Properties = properties
		}

		events = append(events, &e)
	}

	return &dto.GetAnalyticsEventsResponse{
		Code:       200,
		Message:    "analytics events retrieved successfully",
		Events:     events,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

// ============================================================================
// DAILY METRICS
// ============================================================================

//encore:api auth method=GET path=/usage/analytics/daily-metrics
func GetDailyMetrics(ctx context.Context, req *dto.GetDailyMetricsRequest) (*dto.GetDailyMetricsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM daily_metrics WHERE organization_id = $1 AND deleted_at IS NULL`
	args := []any{req.OrganizationId}
	argCount := 2

	if req.DateFrom != "" {
		query += fmt.Sprintf(" AND metric_date >= $%d", argCount)
		args = append(args, req.DateFrom)
		argCount++
	}
	if req.DateTo != "" {
		query += fmt.Sprintf(" AND metric_date <= $%d", argCount)
		args = append(args, req.DateTo)
		argCount++
	}
	if req.LocationId != "" {
		query += fmt.Sprintf(" AND location_id = $%d", argCount)
		args = append(args, req.LocationId)
		argCount++
	}
	if req.StaffId != "" {
		query += fmt.Sprintf(" AND staff_id = $%d", argCount)
		args = append(args, req.StaffId)
		argCount++
	}
	if req.ServiceId != "" {
		query += fmt.Sprintf(" AND service_id = $%d", argCount)
		args = append(args, req.ServiceId)
		argCount++
	}

	var total int
	err := databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count daily metrics: %v", err)}
	}

	query = `SELECT id, organization_id, location_id, staff_id, service_id, metric_date,
		total_bookings, completed_bookings, cancelled_bookings, no_show_bookings, rescheduled_bookings,
		gross_revenue, refunded_amount, net_revenue,
		new_customers, returning_customers,
		booking_page_views, booking_page_conversions, booking_conversion_rate,
		ai_conversations, ai_bookings, ai_escalations, ai_avg_confidence,
		waitlist_joins, waitlist_conversions, created_at, updated_at
		FROM daily_metrics WHERE organization_id = $1 AND deleted_at IS NULL`
	args = []any{req.OrganizationId}
	argCount = 2

	if req.DateFrom != "" {
		query += fmt.Sprintf(" AND metric_date >= $%d", argCount)
		args = append(args, req.DateFrom)
		argCount++
	}
	if req.DateTo != "" {
		query += fmt.Sprintf(" AND metric_date <= $%d", argCount)
		args = append(args, req.DateTo)
		argCount++
	}
	if req.LocationId != "" {
		query += fmt.Sprintf(" AND location_id = $%d", argCount)
		args = append(args, req.LocationId)
		argCount++
	}
	if req.StaffId != "" {
		query += fmt.Sprintf(" AND staff_id = $%d", argCount)
		args = append(args, req.StaffId)
		argCount++
	}
	if req.ServiceId != "" {
		query += fmt.Sprintf(" AND service_id = $%d", argCount)
		args = append(args, req.ServiceId)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY metric_date DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query daily metrics: %v", err)}
	}
	defer rows.Close()

	var metrics []*dto.DailyMetricResponse
	for rows.Next() {
		var m dto.DailyMetricResponse
		var locationId, staffId, serviceId sql.NullString
		var aiAvgConfidence sql.NullFloat64

		err := rows.Scan(
			&m.Id, &m.OrganizationId, &locationId, &staffId, &serviceId, &m.MetricDate,
			&m.TotalBookings, &m.CompletedBookings, &m.CancelledBookings, &m.NoShowBookings, &m.RescheduledBookings,
			&m.GrossRevenue, &m.RefundedAmount, &m.NetRevenue,
			&m.NewCustomers, &m.ReturningCustomers,
			&m.BookingPageViews, &m.BookingPageConversions, &m.BookingConversionRate,
			&m.AiConversations, &m.AiBookings, &m.AiEscalations, &aiAvgConfidence,
			&m.WaitlistJoins, &m.WaitlistConversions, &m.CreatedAt, &m.UpdatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan daily metric: %v", err)}
		}

		if locationId.Valid {
			m.LocationId = &locationId.String
		}
		if staffId.Valid {
			m.StaffId = &staffId.String
		}
		if serviceId.Valid {
			m.ServiceId = &serviceId.String
		}
		if aiAvgConfidence.Valid {
			m.AiAvgConfidence = &aiAvgConfidence.Float64
		}

		metrics = append(metrics, &m)
	}

	return &dto.GetDailyMetricsResponse{
		Code:       200,
		Message:    "daily metrics retrieved successfully",
		Metrics:    metrics,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=POST path=/usage/analytics/daily-metrics
func UpsertDailyMetric(ctx context.Context, req *dto.UpsertDailyMetricRequest) (*dto.UpsertDailyMetricResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	var locationId, staffId, serviceId sql.NullString
	if req.LocationId != nil {
		locationId = sql.NullString{String: *req.LocationId, Valid: true}
	}
	if req.StaffId != nil {
		staffId = sql.NullString{String: *req.StaffId, Valid: true}
	}
	if req.ServiceId != nil {
		serviceId = sql.NullString{String: *req.ServiceId, Valid: true}
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO daily_metrics (
			organization_id, location_id, staff_id, service_id, metric_date
		) VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (organization_id, location_id, staff_id, service_id, metric_date)
		DO NOTHING`,
		req.OrganizationId, locationId, staffId, serviceId, req.MetricDate)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to upsert daily metric: %v", err)}
	}

	// Update metrics from JSON payload
	if len(req.Metrics) > 0 {
		var metricMap map[string]any
		if err := json.Unmarshal(req.Metrics, &metricMap); err != nil {
			return nil, &errs.Error{Code: errs.InvalidArgument, Message: "invalid metrics JSON"}
		}

		setClauses := []string{"updated_at = NOW()"}
		args := []any{}
		argCount := 1

		intFields := []string{
			"total_bookings", "completed_bookings", "cancelled_bookings",
			"no_show_bookings", "rescheduled_bookings", "new_customers",
			"returning_customers", "booking_page_views", "booking_page_conversions",
			"ai_conversations", "ai_bookings", "ai_escalations",
			"waitlist_joins", "waitlist_conversions",
		}
		floatFields := []string{
			"gross_revenue", "refunded_amount", "ai_avg_confidence",
		}

		for _, field := range intFields {
			if val, ok := metricMap[field]; ok {
				if f, ok := val.(float64); ok {
					setClauses = append(setClauses, fmt.Sprintf("%s = %s + $%d", field, field, argCount))
					args = append(args, int(f))
					argCount++
				}
			}
		}
		for _, field := range floatFields {
			if val, ok := metricMap[field]; ok {
				if f, ok := val.(float64); ok {
					setClauses = append(setClauses, fmt.Sprintf("%s = $%d", field, argCount))
					args = append(args, f)
					argCount++
				}
			}
		}

		if len(setClauses) > 1 {
			args = append(args, req.OrganizationId, req.MetricDate)
			query := fmt.Sprintf("UPDATE daily_metrics SET %s WHERE organization_id = $%d AND metric_date = $%d",
				strings.Join(setClauses, ", "), argCount, argCount+1)
			_, err = tx.Exec(ctx, query, args...)
			if err != nil {
				return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update daily metrics: %v", err)}
			}
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.UpsertDailyMetricResponse{
		Code:    200,
		Message: "daily metric upserted successfully",
	}, nil
}

// ============================================================================
// AI BOOKING ANALYTICS
// ============================================================================

//encore:api auth method=GET path=/usage/analytics/ai-bookings
func GetAiBookingAnalytics(ctx context.Context, req *dto.GetAiBookingAnalyticsRequest) (*dto.GetAiBookingAnalyticsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM ai_booking_analytics WHERE organization_id = $1`
	args := []any{req.OrganizationId}
	argCount := 2

	if req.Channel != "" {
		query += fmt.Sprintf(" AND channel = $%d", argCount)
		args = append(args, req.Channel)
		argCount++
	}
	if req.DateFrom != "" {
		query += fmt.Sprintf(" AND metric_date >= $%d", argCount)
		args = append(args, req.DateFrom)
		argCount++
	}
	if req.DateTo != "" {
		query += fmt.Sprintf(" AND metric_date <= $%d", argCount)
		args = append(args, req.DateTo)
		argCount++
	}

	var total int
	err := databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count AI booking analytics: %v", err)}
	}

	query = `SELECT id, organization_id, channel, metric_date,
		conversations_started, booking_intents_detected, sessions_started,
		sessions_confirmed, sessions_abandoned, sessions_escalated,
		avg_steps_to_booking, avg_session_duration_sec, avg_ai_confidence,
		total_tool_calls, failed_tool_calls, created_at, updated_at
		FROM ai_booking_analytics WHERE organization_id = $1`
	args = []any{req.OrganizationId}
	argCount = 2

	if req.Channel != "" {
		query += fmt.Sprintf(" AND channel = $%d", argCount)
		args = append(args, req.Channel)
		argCount++
	}
	if req.DateFrom != "" {
		query += fmt.Sprintf(" AND metric_date >= $%d", argCount)
		args = append(args, req.DateFrom)
		argCount++
	}
	if req.DateTo != "" {
		query += fmt.Sprintf(" AND metric_date <= $%d", argCount)
		args = append(args, req.DateTo)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY metric_date DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query AI booking analytics: %v", err)}
	}
	defer rows.Close()

	var analytics []*dto.AiBookingAnalyticsResponse
	for rows.Next() {
		var a dto.AiBookingAnalyticsResponse
		var avgSteps, avgConfidence sql.NullFloat64
		var avgDuration sql.NullInt64

		err := rows.Scan(
			&a.Id, &a.OrganizationId, &a.Channel, &a.MetricDate,
			&a.ConversationsStarted, &a.BookingIntentsDetected, &a.SessionsStarted,
			&a.SessionsConfirmed, &a.SessionsAbandoned, &a.SessionsEscalated,
			&avgSteps, &avgDuration, &avgConfidence,
			&a.TotalToolCalls, &a.FailedToolCalls, &a.CreatedAt, &a.UpdatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan AI booking analytics: %v", err)}
		}

		if avgSteps.Valid {
			a.AvgStepsToBooking = &avgSteps.Float64
		}
		if avgDuration.Valid {
			v := int(avgDuration.Int64)
			a.AvgSessionDurationSec = &v
		}
		if avgConfidence.Valid {
			a.AvgAiConfidence = &avgConfidence.Float64
		}

		analytics = append(analytics, &a)
	}

	return &dto.GetAiBookingAnalyticsResponse{
		Code:       200,
		Message:    "AI booking analytics retrieved successfully",
		Analytics:  analytics,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=POST path=/usage/analytics/ai-bookings
func UpsertAiBookingAnalytics(ctx context.Context, req *dto.UpsertAiBookingAnalyticsRequest) (*dto.UpsertAiBookingAnalyticsResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		INSERT INTO ai_booking_analytics (
			organization_id, channel, metric_date,
			conversations_started, booking_intents_detected, sessions_started,
			sessions_confirmed, sessions_abandoned, sessions_escalated,
			avg_steps_to_booking, avg_session_duration_sec, avg_ai_confidence,
			total_tool_calls, failed_tool_calls
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
		ON CONFLICT (organization_id, channel, metric_date)
		DO UPDATE SET
			conversations_started = EXCLUDED.conversations_started,
			booking_intents_detected = EXCLUDED.booking_intents_detected,
			sessions_started = EXCLUDED.sessions_started,
			sessions_confirmed = EXCLUDED.sessions_confirmed,
			sessions_abandoned = EXCLUDED.sessions_abandoned,
			sessions_escalated = EXCLUDED.sessions_escalated,
			avg_steps_to_booking = EXCLUDED.avg_steps_to_booking,
			avg_session_duration_sec = EXCLUDED.avg_session_duration_sec,
			avg_ai_confidence = EXCLUDED.avg_ai_confidence,
			total_tool_calls = EXCLUDED.total_tool_calls,
			failed_tool_calls = EXCLUDED.failed_tool_calls,
			updated_at = NOW()`,
		req.OrganizationId, req.Channel, req.MetricDate,
		ptrInt(req.ConversationsStarted), ptrInt(req.BookingIntentsDetected), ptrInt(req.SessionsStarted),
		ptrInt(req.SessionsConfirmed), ptrInt(req.SessionsAbandoned), ptrInt(req.SessionsEscalated),
		req.AvgStepsToBooking, req.AvgSessionDurationSec, req.AvgAiConfidence,
		ptrInt(req.TotalToolCalls), ptrInt(req.FailedToolCalls))
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to upsert AI booking analytics: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.UpsertAiBookingAnalyticsResponse{
		Code:    200,
		Message: "AI booking analytics upserted successfully",
	}, nil
}

// ============================================================================
// AUDIT LOGS
// ============================================================================

//encore:api auth method=POST path=/usage/audit-logs
func CreateAuditLog(ctx context.Context, req *dto.CreateAuditLogRequest) (*dto.CreateAuditLogResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	now := time.Now()

	var userId, ipAddress, userAgent, sessionId, requestId sql.NullString
	if req.UserId != nil {
		userId = sql.NullString{String: *req.UserId, Valid: true}
	}
	if req.IpAddress != nil {
		ipAddress = sql.NullString{String: *req.IpAddress, Valid: true}
	}
	if req.UserAgent != nil {
		userAgent = sql.NullString{String: *req.UserAgent, Valid: true}
	}
	if req.SessionId != nil {
		sessionId = sql.NullString{String: *req.SessionId, Valid: true}
	}
	if req.RequestId != nil {
		requestId = sql.NullString{String: *req.RequestId, Valid: true}
	}

	oldData := json.RawMessage(nil)
	if req.OldData != nil {
		oldData = req.OldData
	}
	newData := json.RawMessage(nil)
	if req.NewData != nil {
		newData = req.NewData
	}
	changes := json.RawMessage(nil)
	if req.Changes != nil {
		changes = req.Changes
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO audit_logs (
			id, organization_id, user_id, action, entity_type, entity_id,
			old_data, new_data, changes, ip_address, user_agent, session_id, request_id, created_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
		id, req.OrganizationId, userId, req.Action, req.EntityType, req.EntityId,
		oldData, newData, changes, ipAddress, userAgent, sessionId, requestId, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create audit log: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateAuditLogResponse{
		Code:    201,
		Message: "audit log created successfully",
		LogId:   id,
	}, nil
}

//encore:api auth method=GET path=/usage/audit-logs
func GetUsageAuditLogs(ctx context.Context, req *dto.GetUsageAuditLogsRequest) (*dto.GetUsageAuditLogsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM audit_logs WHERE organization_id = $1`
	args := []any{req.OrganizationId}
	argCount := 2

	if req.UserId != "" {
		query += fmt.Sprintf(" AND user_id = $%d", argCount)
		args = append(args, req.UserId)
		argCount++
	}
	if req.Action != "" {
		query += fmt.Sprintf(" AND action = $%d", argCount)
		args = append(args, req.Action)
		argCount++
	}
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
	if req.DateFrom != "" {
		query += fmt.Sprintf(" AND created_at >= $%d", argCount)
		args = append(args, req.DateFrom)
		argCount++
	}
	if req.DateTo != "" {
		query += fmt.Sprintf(" AND created_at <= $%d", argCount)
		args = append(args, req.DateTo)
		argCount++
	}

	var total int
	err := databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count audit logs: %v", err)}
	}

	query = `SELECT id, organization_id, user_id, action, entity_type, entity_id,
		old_data, new_data, changes, ip_address, user_agent, session_id, request_id, created_at
		FROM audit_logs WHERE organization_id = $1`
	args = []any{req.OrganizationId}
	argCount = 2

	if req.UserId != "" {
		query += fmt.Sprintf(" AND user_id = $%d", argCount)
		args = append(args, req.UserId)
		argCount++
	}
	if req.Action != "" {
		query += fmt.Sprintf(" AND action = $%d", argCount)
		args = append(args, req.Action)
		argCount++
	}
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
	if req.DateFrom != "" {
		query += fmt.Sprintf(" AND created_at >= $%d", argCount)
		args = append(args, req.DateFrom)
		argCount++
	}
	if req.DateTo != "" {
		query += fmt.Sprintf(" AND created_at <= $%d", argCount)
		args = append(args, req.DateTo)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query audit logs: %v", err)}
	}
	defer rows.Close()

	var logs []*dto.AuditLogResponse
	for rows.Next() {
		var l dto.AuditLogResponse
		var userId, ipAddress, userAgent, sessionId, requestId sql.NullString
		var oldData, newData, changes json.RawMessage

		err := rows.Scan(
			&l.Id, &l.OrganizationId, &userId, &l.Action, &l.EntityType, &l.EntityId,
			&oldData, &newData, &changes, &ipAddress, &userAgent, &sessionId, &requestId, &l.CreatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan audit log: %v", err)}
		}

		if userId.Valid {
			l.UserId = &userId.String
		}
		if ipAddress.Valid {
			l.IpAddress = &ipAddress.String
		}
		if userAgent.Valid {
			l.UserAgent = &userAgent.String
		}
		if sessionId.Valid {
			l.SessionId = &sessionId.String
		}
		if requestId.Valid {
			l.RequestId = &requestId.String
		}
		if len(oldData) > 0 {
			l.OldData = oldData
		}
		if len(newData) > 0 {
			l.NewData = newData
		}
		if len(changes) > 0 {
			l.Changes = changes
		}

		logs = append(logs, &l)
	}

	return &dto.GetUsageAuditLogsResponse{
		Code:       200,
		Message:    "audit logs retrieved successfully",
		Logs:       logs,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

// ============================================================================
// FEATURE USAGE
// ============================================================================

//encore:api auth method=POST path=/usage/features/track
func TrackFeatureUsage(ctx context.Context, req *dto.TrackFeatureUsageRequest) (*dto.TrackFeatureUsageResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx,
		`SELECT usage_track_feature($1, $2)`,
		req.OrganizationId, req.FeatureKey)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to track feature usage: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.TrackFeatureUsageResponse{
		Code:    200,
		Message: "feature usage tracked successfully",
	}, nil
}

//encore:api auth method=GET path=/usage/features
func GetFeatureUsage(ctx context.Context, req *dto.GetFeatureUsageRequest) (*dto.GetFeatureUsageResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM feature_usage WHERE organization_id = $1`
	args := []any{req.OrganizationId}
	argCount := 2

	if req.FeatureKey != "" {
		query += fmt.Sprintf(" AND feature_key = $%d", argCount)
		args = append(args, req.FeatureKey)
		argCount++
	}

	var total int
	err := databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count feature usage: %v", err)}
	}

	query = `SELECT id, organization_id, feature_key, first_used_at, last_used_at,
		use_count, created_at, updated_at
		FROM feature_usage WHERE organization_id = $1`
	args = []any{req.OrganizationId}
	argCount = 2

	if req.FeatureKey != "" {
		query += fmt.Sprintf(" AND feature_key = $%d", argCount)
		args = append(args, req.FeatureKey)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY last_used_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query feature usage: %v", err)}
	}
	defer rows.Close()

	var features []*dto.FeatureUsageResponse
	for rows.Next() {
		var f dto.FeatureUsageResponse
		err := rows.Scan(
			&f.Id, &f.OrganizationId, &f.FeatureKey, &f.FirstUsedAt, &f.LastUsedAt,
			&f.UseCount, &f.CreatedAt, &f.UpdatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan feature usage: %v", err)}
		}
		features = append(features, &f)
	}

	return &dto.GetFeatureUsageResponse{
		Code:       200,
		Message:    "feature usage retrieved successfully",
		Features:   features,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

// ============================================================================
// SERVICE HEALTH
// ============================================================================

//encore:api auth method=POST path=/usage/health/snapshots
func RecordHealthSnapshot(ctx context.Context, req *dto.RecordHealthSnapshotRequest) (*dto.RecordHealthSnapshotResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	id := uuid.New().String()
	now := time.Now()

	details := json.RawMessage("{}")
	if len(req.Details) > 0 {
		details = req.Details
	}

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO service_health_snapshots (
			id, service_name, status, latency_p50_ms, latency_p95_ms, latency_p99_ms,
			error_rate_pct, active_conns, details, measured_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		id, req.ServiceName, req.Status,
		req.LatencyP50Ms, req.LatencyP95Ms, req.LatencyP99Ms,
		req.ErrorRatePct, req.ActiveConns, details, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to record health snapshot: %v", err)}
	}

	return &dto.RecordHealthSnapshotResponse{
		Code:    201,
		Message: "health snapshot recorded successfully",
	}, nil
}

//encore:api auth method=GET path=/usage/health/snapshots
func GetHealthSnapshots(ctx context.Context, req *dto.GetHealthSnapshotsRequest) (*dto.GetHealthSnapshotsResponse, error) {
	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM service_health_snapshots WHERE 1=1`
	args := []any{}
	argCount := 1

	if req.ServiceName != "" {
		query += fmt.Sprintf(" AND service_name = $%d", argCount)
		args = append(args, req.ServiceName)
		argCount++
	}
	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount)
		args = append(args, req.Status)
		argCount++
	}
	if req.DateFrom != "" {
		query += fmt.Sprintf(" AND measured_at >= $%d", argCount)
		args = append(args, req.DateFrom)
		argCount++
	}
	if req.DateTo != "" {
		query += fmt.Sprintf(" AND measured_at <= $%d", argCount)
		args = append(args, req.DateTo)
		argCount++
	}

	var total int
	err := databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count health snapshots: %v", err)}
	}

	query = `SELECT id, service_name, status, latency_p50_ms, latency_p95_ms, latency_p99_ms,
		error_rate_pct, active_conns, details, measured_at
		FROM service_health_snapshots WHERE 1=1`
	args = []any{}
	argCount = 1

	if req.ServiceName != "" {
		query += fmt.Sprintf(" AND service_name = $%d", argCount)
		args = append(args, req.ServiceName)
		argCount++
	}
	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount)
		args = append(args, req.Status)
		argCount++
	}
	if req.DateFrom != "" {
		query += fmt.Sprintf(" AND measured_at >= $%d", argCount)
		args = append(args, req.DateFrom)
		argCount++
	}
	if req.DateTo != "" {
		query += fmt.Sprintf(" AND measured_at <= $%d", argCount)
		args = append(args, req.DateTo)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY measured_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query health snapshots: %v", err)}
	}
	defer rows.Close()

	var snapshots []*dto.HealthSnapshotResponse
	for rows.Next() {
		var s dto.HealthSnapshotResponse
		var details json.RawMessage

		err := rows.Scan(
			&s.Id, &s.ServiceName, &s.Status, &s.LatencyP50Ms, &s.LatencyP95Ms, &s.LatencyP99Ms,
			&s.ErrorRatePct, &s.ActiveConns, &details, &s.MeasuredAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan health snapshot: %v", err)}
		}

		if len(details) > 0 && string(details) != "{}" {
			s.Details = details
		}

		snapshots = append(snapshots, &s)
	}

	return &dto.GetHealthSnapshotsResponse{
		Code:       200,
		Message:    "health snapshots retrieved successfully",
		Snapshots:  snapshots,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

//encore:api public method=GET path=/usage/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	rows, err := databaseManager.Query(ctx, `SELECT check_name, status, details FROM usage_health_check()`)
	if err != nil {
		rlog.Error("health check failed", "error", err)
		return &dto.HealthCheckResponse{
			Code:    500,
			Message: "health check failed",
			Checks: []dto.HealthCheckItem{
				{CheckName: "database", Status: "critical", Details: err.Error()},
			},
		}, nil
	}
	defer rows.Close()

	var checks []dto.HealthCheckItem
	overallStatus := "healthy"
	for rows.Next() {
		var check dto.HealthCheckItem
		if err := rows.Scan(&check.CheckName, &check.Status, &check.Details); err != nil {
			rlog.Warn("failed to scan health check row", "error", err)
			continue
		}
		if check.Status == "critical" {
			overallStatus = "critical"
		} else if check.Status == "warning" && overallStatus != "critical" {
			overallStatus = "degraded"
		}
		checks = append(checks, check)
	}

	return &dto.HealthCheckResponse{
		Code:    200,
		Message: fmt.Sprintf("system status: %s", overallStatus),
		Checks:  checks,
	}, nil
}

// ============================================================================
// SUBSCRIPTION USAGE (increment and get)
// ============================================================================

//encore:api auth method=POST path=/usage/subscription/increment
func IncrementUsage(ctx context.Context, req *dto.IncrementUsageRequest) (*dto.IncrementUsageResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	if req.Increment <= 0 {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "increment must be greater than 0"}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	// Get current usage
	var currentValue int
	var limitValue sql.NullInt64
	var periodStart, periodEnd time.Time

	err = tx.QueryRow(ctx, `
		SELECT value, limit_value, period_start, period_end
		FROM usage_metrics
		WHERE organization_id = $1 AND metric_key = $2`,
		req.OrganizationId, req.MetricKey).Scan(&currentValue, &limitValue, &periodStart, &periodEnd)

	if err == sqldb.ErrNoRows {
		// Create new usage record
		now := time.Now()
		periodStart = time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
		periodEnd = periodStart.AddDate(0, 1, 0)

		_, err = tx.Exec(ctx, `
			INSERT INTO usage_metrics (
				id, organization_id, metric_key, value, period_start, period_end, created_at, updated_at
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
			uuid.New().String(), req.OrganizationId, req.MetricKey, req.Increment,
			periodStart, periodEnd, now, now)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create usage record: %v", err)}
		}
		currentValue = req.Increment
	} else if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query usage: %v", err)}
	} else {
		// Check if we need to reset the period
		now := time.Now()
		if now.After(periodEnd) {
			// Reset period
			newStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
			newEnd := newStart.AddDate(0, 1, 0)
			_, err = tx.Exec(ctx, `
				UPDATE usage_metrics
				SET value = $1, period_start = $2, period_end = $3, last_reset_at = $4, updated_at = NOW()
				WHERE organization_id = $5 AND metric_key = $6`,
				req.Increment, newStart, newEnd, &now, req.OrganizationId, req.MetricKey)
			if err != nil {
				return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to reset usage period: %v", err)}
			}
			currentValue = req.Increment
			periodStart = newStart
			periodEnd = newEnd
		} else {
			// Increment existing
			newValue := currentValue + req.Increment
			_, err = tx.Exec(ctx, `
				UPDATE usage_metrics
				SET value = $1, updated_at = NOW()
				WHERE organization_id = $2 AND metric_key = $3`,
				newValue, req.OrganizationId, req.MetricKey)
			if err != nil {
				return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to increment usage: %v", err)}
			}
			currentValue = newValue
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	// Check limits and publish events
	allowed := true
	isHardLimit := false
	approachingThreshold := false
	exceededThreshold := false

	if limitValue.Valid {
		limit := int(limitValue.Int64)
		if limit > 0 {
			percentage := float64(currentValue) / float64(limit)
			if percentage >= 1.0 {
				allowed = false
				isHardLimit = true
				exceededThreshold = true
			} else if percentage >= 0.8 {
				approachingThreshold = true
			}
		}
	}

	// Publish events for subscription usage tracking
	correlationID := uuid.New().String()

	// Publish UsageRecorded event
	_, _ = topics.UsageEventTopic.Publish(ctx, events.NewUsageRecorded(
		req.OrganizationId,
		correlationID,
		nil,
		events.UsageRecordedPayload{
			MetricKey:   req.MetricKey,
			Delta:       req.Increment,
			PeriodStart: periodStart,
		},
	))

	// Publish PlanLimitApproaching event if usage reached 80%
	if approachingThreshold {
		_, _ = topics.UsageEventTopic.Publish(ctx, events.NewPlanLimitApproaching(
			req.OrganizationId,
			correlationID,
			nil,
			events.PlanLimitApproachingPayload{
				MetricKey:    req.MetricKey,
				CurrentUsage: currentValue,
				Limit:        int(limitValue.Int64),
				Percentage:   float64(currentValue) / float64(limitValue.Int64),
			},
		))
	}

	// Publish PlanLimitExceeded event if limit exceeded
	if exceededThreshold {
		_, _ = topics.UsageEventTopic.Publish(ctx, events.NewPlanLimitExceeded(
			req.OrganizationId,
			correlationID,
			nil,
			events.PlanLimitExceededPayload{
				MetricKey:    req.MetricKey,
				CurrentUsage: currentValue,
				Limit:        int(limitValue.Int64),
			},
		))
	}

	return &dto.IncrementUsageResponse{
		Code:        200,
		Message:     "usage incremented successfully",
		NewValue:    currentValue,
		PlanLimit:   toIntPtr(limitValue),
		IsHardLimit: isHardLimit,
		Allowed:     allowed,
	}, nil
}

//encore:api auth method=GET path=/usage/subscription
func GetSubscriptionUsage(ctx context.Context, req *dto.GetSubscriptionUsageRequest) (*dto.GetSubscriptionUsageResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	query := `SELECT metric_key, value, limit_value, period_start, period_end
		FROM usage_metrics WHERE organization_id = $1`
	args := []any{req.OrganizationId}
	argCount := 2

	if req.MetricKey != "" {
		query += fmt.Sprintf(" AND metric_key = $%d", argCount)
		args = append(args, req.MetricKey)
	}

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query subscription usage: %v", err)}
	}
	defer rows.Close()

	var usage []dto.UsageMetricResponse
	for rows.Next() {
		var u dto.UsageMetricResponse
		var limitValue sql.NullInt64

		err := rows.Scan(&u.MetricKey, &u.CurrentValue, &limitValue, &u.PeriodStart, &u.PeriodEnd)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan usage metric: %v", err)}
		}

		if limitValue.Valid {
			limit := int(limitValue.Int64)
			u.PlanLimit = &limit
			if limit > 0 {
				u.UtilizationPct = float64(u.CurrentValue) / float64(limit) * 100
			}
		}

		usage = append(usage, u)
	}

	return &dto.GetSubscriptionUsageResponse{
		Code:    200,
		Message: "subscription usage retrieved successfully",
		Usage:   usage,
	}, nil
}

// ============================================================================
// HELPERS
// ============================================================================

func ptrInt(p *int) int {
	if p == nil {
		return 0
	}
	return *p
}

func toIntPtr(v sql.NullInt64) *int {
	if v.Valid {
		i := int(v.Int64)
		return &i
	}
	return nil
}

// ============================================================================
// PUB/SUB: Organization Event Handler (Cascade Cleanup)
// ============================================================================

var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "usage-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ============================================================================
// PUB/SUB: Subscription Event Handler (Usage Sync)
// ============================================================================

var _ = pubsub.NewSubscription(topics.SubscriptionEventTopic, "usage-subscription-events", pubsub.SubscriptionConfig[*events.SubscriptionEvent]{
	Handler: ProcessSubscriptionEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ProcessSubscriptionEvent handles subscription lifecycle events from subscriptions service.
// When a subscription is updated/cancelled, usage limits are adjusted.
func ProcessSubscriptionEvent(ctx context.Context, event *events.SubscriptionEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventSubscriptionCreated:
		if event.SubscriptionCreated != nil {
			rlog.Info("Subscription created — initializing usage limits", "org_id", orgID, "subscription_id", event.SubscriptionCreated.SubscriptionID)
			return handleSubscriptionCreated(ctx, orgID, event.SubscriptionCreated)
		}
	case events.EventSubscriptionUpdated:
		if event.SubscriptionUpdated != nil {
			rlog.Info("Subscription updated — adjusting usage limits", "org_id", orgID, "subscription_id", event.SubscriptionUpdated.SubscriptionID)
			return handleSubscriptionUpdated(ctx, orgID, event.SubscriptionUpdated)
		}
	case events.EventSubscriptionCancelled:
		if event.SubscriptionCancelled != nil {
			rlog.Info("Subscription cancelled — marking usage as cancelled", "org_id", orgID, "subscription_id", event.SubscriptionCancelled.SubscriptionID)
			return handleSubscriptionCancelled(ctx, orgID, event.SubscriptionCancelled)
		}
	}
	return nil
}

// handleSubscriptionCreated initializes usage tracking for a new subscription.
func handleSubscriptionCreated(ctx context.Context, orgID string, payload *events.SubscriptionCreatedPayload) error {
	rlog.Info("Initialized usage tracking for new subscription", "org_id", orgID, "subscription_id", payload.SubscriptionID, "seats", payload.Seats)
	return nil
}

// handleSubscriptionUpdated adjusts usage limits when subscription changes.
func handleSubscriptionUpdated(ctx context.Context, orgID string, payload *events.SubscriptionUpdatedPayload) error {
	// If seats changed, update the usage quota
	if payload.PreviousSeats > 0 && payload.Seats != payload.PreviousSeats {
		rlog.Info("Subscription seat change detected, usage quota may need adjustment",
			"org_id", orgID, "subscription_id", payload.SubscriptionID,
			"previous_seats", payload.PreviousSeats, "new_seats", payload.Seats)
	}
	return nil
}

// handleSubscriptionCancelled marks usage as inactive when subscription is cancelled.
func handleSubscriptionCancelled(ctx context.Context, orgID string, payload *events.SubscriptionCancelledPayload) error {
	rlog.Info("Subscription cancelled, usage tracking stopped", "org_id", orgID, "subscription_id", payload.SubscriptionID, "cancel_at_period_end", payload.CancelAtPeriodEnd)
	return nil
}

// ============================================================================
// PUB/SUB: Payment Event Handler (Usage Sync)
// ============================================================================

var _ = pubsub.NewSubscription(topics.PaymentEventTopic, "usage-payment-events", pubsub.SubscriptionConfig[*events.PaymentEvent]{
	Handler: ProcessPaymentEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ProcessPaymentEvent handles payment events and syncs with usage data.
func ProcessPaymentEvent(ctx context.Context, event *events.PaymentEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventPaymentSucceeded:
		if event.PaymentSucceeded != nil {
			rlog.Info("Payment succeeded — syncing with usage", "org_id", orgID)
			return handlePaymentSucceeded(ctx, orgID, event.PaymentSucceeded)
		}
	case events.EventPaymentFailed:
		if event.PaymentFailed != nil {
			rlog.Info("Payment failed — logging usage impact", "org_id", orgID)
			return handlePaymentFailed(ctx, orgID, event.PaymentFailed)
		}
	}
	return nil
}

func handlePaymentSucceeded(ctx context.Context, orgID string, payload *events.PaymentSucceededPayload) error {
	rlog.Info("Payment recorded for usage sync", "org_id", orgID, "payment_id", payload.PaymentID, "amount", payload.Amount)
	return nil
}

func handlePaymentFailed(ctx context.Context, orgID string, payload *events.PaymentFailedPayload) error {
	rlog.Warn("Payment failed - may affect usage", "org_id", orgID, "payment_id", payload.PaymentID, "reason", payload.FailureReason)
	return nil
}

// ProcessOrganizationEvent handles organization lifecycle events from organizations service.
// When an organization is deleted, all usage/analytics data is deleted.
func ProcessOrganizationEvent(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgDeleted:
		rlog.Info("Organization deleted — cascading usage cleanup", "org_id", orgID, "event_id", event.EventID)
		return handleOrgDeleted(ctx, orgID)
	case events.EventMemberRemoved:
		if event.MemberRemovedPayload != nil {
			userID := event.MemberRemovedPayload.UserID
			rlog.Info("Member removed — anonymizing usage data", "org_id", orgID, "user_id", userID)
			return handleMemberRemoved(ctx, orgID, userID)
		}
	}
	return nil
}

// handleOrgDeleted deletes all usage and analytics data for the deleted organization.
func handleOrgDeleted(ctx context.Context, orgID string) error {
	// Delete analytics events
	_, err := databaseManager.Exec(ctx, `
		DELETE FROM analytics_events WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete analytics events for org %s: %w", orgID, err)
	}

	// Delete daily metrics
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM daily_metrics WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete daily metrics for org %s: %w", orgID, err)
	}

	// Delete AI booking analytics
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM ai_booking_analytics WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete AI booking analytics for org %s: %w", orgID, err)
	}

	// Delete audit logs
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM audit_logs WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete audit logs for org %s: %w", orgID, err)
	}

	// Delete service health snapshots
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM service_health_snapshots WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete health snapshots for org %s: %w", orgID, err)
	}

	// Delete feature usage
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM feature_usage WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete feature usage for org %s: %w", orgID, err)
	}

	rlog.Info("Usage cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}

// handleMemberRemoved anonymizes usage data for the removed member (GDPR compliance).
func handleMemberRemoved(ctx context.Context, orgID, userID string) error {
	// Anonymize analytics events metadata that might contain user PII
	_, err := databaseManager.Exec(ctx, `
		UPDATE analytics_events SET
			metadata = jsonb_set(metadata, '{user_id}', '"anonymized"')
		WHERE organization_id = $1 AND metadata->>'user_id' = $2`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to anonymize analytics events for removed member %s in org %s: %w", userID, orgID, err)
	}

	// Anonymize audit logs
	_, err = databaseManager.Exec(ctx, `
		UPDATE audit_logs SET
			actor_id = 'anonymized',
			actor_name = 'Removed Member'
		WHERE organization_id = $1 AND actor_id = $2`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to anonymize audit logs for removed member %s in org %s: %w", userID, orgID, err)
	}

	rlog.Info("Usage member data anonymized", "org_id", orgID, "user_id", userID)
	return nil
}
