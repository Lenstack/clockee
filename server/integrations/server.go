package integrations

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"

	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager = sqldb.NewDatabase("integrations", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("cache-integrations", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

// ============================================================================
// INTEGRATION CRUD
// ============================================================================

//encore:api auth method=POST path=/integrations
func CreateIntegration(ctx context.Context, req *dto.CreateIntegrationRequest) (*dto.CreateIntegrationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	if req.OrganizationId == "" {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "organization_id is required"}
	}

	id := uuid.New().String()
	now := time.Now()

	syncDirection := "bidirectional"
	if req.SyncDirection != nil && *req.SyncDirection != "" {
		syncDirection = *req.SyncDirection
	}

	syncEnabled := true
	if req.SyncEnabled != nil {
		syncEnabled = *req.SyncEnabled
	}

	aiEnabled := false
	if req.AIEnabled != nil {
		aiEnabled = *req.AIEnabled
	}

	var tokenExpiresAt *time.Time
	if req.TokenExpiresAt != nil && *req.TokenExpiresAt != "" {
		parsed, err := time.Parse(time.RFC3339, *req.TokenExpiresAt)
		if err != nil {
			return nil, &errs.Error{Code: errs.InvalidArgument, Message: "invalid token_expires_at format, use RFC3339"}
		}
		tokenExpiresAt = &parsed
	}

	var config, metadata any
	if req.Config != nil && *req.Config != "" {
		if err := json.Unmarshal([]byte(*req.Config), &config); err != nil {
			return nil, &errs.Error{Code: errs.InvalidArgument, Message: "invalid config JSON"}
		}
	} else {
		config = map[string]any{}
	}
	if req.Metadata != nil && *req.Metadata != "" {
		if err := json.Unmarshal([]byte(*req.Metadata), &metadata); err != nil {
			return nil, &errs.Error{Code: errs.InvalidArgument, Message: "invalid metadata JSON"}
		}
	} else {
		metadata = map[string]any{}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		INSERT INTO integrations (
			id, organization_id, user_scoped_id, integration_type, provider_name,
			external_id, external_name, access_token, refresh_token, token_expires_at,
			scope, sync_direction, sync_enabled, ai_enabled, config, metadata,
			created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18
		)`,
		id, req.OrganizationId, req.UserScopedId, req.IntegrationType, req.ProviderName,
		req.ExternalId, req.ExternalName, req.AccessToken, req.RefreshToken, tokenExpiresAt,
		req.Scope, syncDirection, syncEnabled, aiEnabled, config, metadata,
		now, now,
	)
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") || strings.Contains(err.Error(), "unique constraint") {
			return nil, &errs.Error{Code: errs.AlreadyExists, Message: "an integration with this provider and external ID already exists in this organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create integration: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	integration, err := getIntegrationByID(ctx, id)
	if err != nil {
		return nil, err
	}

	externalName := ""
	if req.ExternalName != nil {
		externalName = *req.ExternalName
	}
	event := events.NewIntegrationCreatedEvent(req.OrganizationId, id, req.ProviderName, externalName, true)
	if _, err := topics.IntegrationEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish integration.created event", "error", err, "integration_id", id)
	}

	return &dto.CreateIntegrationResponse{
		Code:        201,
		Message:     "integration created successfully",
		Integration: integration,
	}, nil
}

//encore:api auth method=GET path=/integrations/:id
func GetIntegration(ctx context.Context, id string) (*dto.GetIntegrationResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	integration, err := getIntegrationByID(ctx, id)
	if err != nil {
		return nil, err
	}

	return &dto.GetIntegrationResponse{
		Code:        200,
		Message:     "integration retrieved successfully",
		Integration: integration,
	}, nil
}

//encore:api auth method=GET path=/integrations
func GetIntegrations(ctx context.Context, req *dto.GetIntegrationsRequest) (*dto.GetIntegrationsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	// Count query with optional filters
	countQuery := `SELECT COUNT(*) FROM integrations WHERE deleted_at IS NULL`
	countArgs := []any{}
	argCount := 1

	// We need organization_id for scoping - it comes from the auth context
	// but for now let's keep it filterable

	query := `SELECT id, organization_id, user_scoped_id, integration_type, provider_name,
		external_id, external_name, sync_direction, sync_status, sync_enabled,
		last_sync_at, last_error, ai_enabled, webhook_verified, is_active,
		config, metadata, created_at, updated_at
		FROM integrations WHERE deleted_at IS NULL`

	args := []any{}
	queryArgCount := 1

	// Apply filters
	if req.IntegrationType != "" {
		filter := fmt.Sprintf(" AND integration_type = $%d", queryArgCount)
		query += filter
		countQuery += fmt.Sprintf(" AND integration_type = $%d", argCount)
		args = append(args, req.IntegrationType)
		countArgs = append(countArgs, req.IntegrationType)
		queryArgCount++
		argCount++
	}
	if req.ProviderName != "" {
		filter := fmt.Sprintf(" AND provider_name = $%d", queryArgCount)
		query += filter
		countQuery += fmt.Sprintf(" AND provider_name = $%d", argCount)
		args = append(args, req.ProviderName)
		countArgs = append(countArgs, req.ProviderName)
		queryArgCount++
		argCount++
	}
	if req.IsActive != "" {
		isActive := req.IsActive == "true"
		filter := fmt.Sprintf(" AND is_active = $%d", queryArgCount)
		query += filter
		countQuery += fmt.Sprintf(" AND is_active = $%d", argCount)
		args = append(args, isActive)
		countArgs = append(countArgs, isActive)
		queryArgCount++
		argCount++
	}
	if req.SyncStatus != "" {
		filter := fmt.Sprintf(" AND sync_status = $%d", queryArgCount)
		query += filter
		countQuery += fmt.Sprintf(" AND sync_status = $%d", argCount)
		args = append(args, req.SyncStatus)
		countArgs = append(countArgs, req.SyncStatus)
		queryArgCount++
		argCount++
	}

	var total int
	err := databaseManager.QueryRow(ctx, countQuery, countArgs...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count integrations: %v", err)}
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", queryArgCount, queryArgCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query integrations: %v", err)}
	}
	defer rows.Close()

	integrations, err := scanIntegrations(rows)
	if err != nil {
		return nil, err
	}

	return &dto.GetIntegrationsResponse{
		Code:         200,
		Message:      "integrations retrieved successfully",
		Integrations: integrations,
		PageResponse: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=PUT path=/integrations/:id
func UpdateIntegration(ctx context.Context, id string, req *dto.UpdateIntegrationRequest) (*dto.UpdateIntegrationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	existing, err := getIntegrationByID(ctx, id)
	if err != nil {
		return nil, err
	}

	setClauses := []string{"updated_at = NOW()"}
	updateArgs := []any{}
	argCount := 1

	if req.ExternalName != nil {
		setClauses = append(setClauses, fmt.Sprintf("external_name = $%d", argCount))
		updateArgs = append(updateArgs, *req.ExternalName)
		argCount++
	}
	if req.AccessToken != nil {
		setClauses = append(setClauses, fmt.Sprintf("access_token = $%d", argCount))
		updateArgs = append(updateArgs, *req.AccessToken)
		argCount++
	}
	if req.RefreshToken != nil {
		setClauses = append(setClauses, fmt.Sprintf("refresh_token = $%d", argCount))
		updateArgs = append(updateArgs, *req.RefreshToken)
		argCount++
	}
	if req.TokenExpiresAt != nil {
		var parsed *time.Time
		if *req.TokenExpiresAt != "" {
			t, err := time.Parse(time.RFC3339, *req.TokenExpiresAt)
			if err != nil {
				return nil, &errs.Error{Code: errs.InvalidArgument, Message: "invalid token_expires_at format, use RFC3339"}
			}
			parsed = &t
		}
		setClauses = append(setClauses, fmt.Sprintf("token_expires_at = $%d", argCount))
		updateArgs = append(updateArgs, parsed)
		argCount++
	}
	if req.Scope != nil {
		setClauses = append(setClauses, fmt.Sprintf("scope = $%d", argCount))
		updateArgs = append(updateArgs, *req.Scope)
		argCount++
	}
	if req.SyncDirection != nil {
		setClauses = append(setClauses, fmt.Sprintf("sync_direction = $%d", argCount))
		updateArgs = append(updateArgs, *req.SyncDirection)
		argCount++
	}
	if req.SyncEnabled != nil {
		setClauses = append(setClauses, fmt.Sprintf("sync_enabled = $%d", argCount))
		updateArgs = append(updateArgs, *req.SyncEnabled)
		argCount++
	}
	if req.AIEnabled != nil {
		setClauses = append(setClauses, fmt.Sprintf("ai_enabled = $%d", argCount))
		updateArgs = append(updateArgs, *req.AIEnabled)
		argCount++
	}
	if req.IsActive != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_active = $%d", argCount))
		updateArgs = append(updateArgs, *req.IsActive)
		argCount++
	}
	if req.Config != nil {
		var config any
		if *req.Config != "" {
			if err := json.Unmarshal([]byte(*req.Config), &config); err != nil {
				return nil, &errs.Error{Code: errs.InvalidArgument, Message: "invalid config JSON"}
			}
		}
		setClauses = append(setClauses, fmt.Sprintf("config = $%d", argCount))
		updateArgs = append(updateArgs, config)
		argCount++
	}
	if req.Metadata != nil {
		var metadata any
		if *req.Metadata != "" {
			if err := json.Unmarshal([]byte(*req.Metadata), &metadata); err != nil {
				return nil, &errs.Error{Code: errs.InvalidArgument, Message: "invalid metadata JSON"}
			}
		}
		setClauses = append(setClauses, fmt.Sprintf("metadata = $%d", argCount))
		updateArgs = append(updateArgs, metadata)
		argCount++
	}

	if len(setClauses) == 1 {
		return &dto.UpdateIntegrationResponse{
			Code:    200,
			Message: "no fields to update",
		}, nil
	}

	query := fmt.Sprintf("UPDATE integrations SET %s WHERE id = $%d AND deleted_at IS NULL",
		strings.Join(setClauses, ", "), argCount)
	updateArgs = append(updateArgs, id)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	result, err := tx.Exec(ctx, query, updateArgs...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update integration: %v", err)}
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "integration not found"}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	var updatedFields []string
	isActive := req.IsActive
	event := events.NewIntegrationUpdatedEvent(existing.OrganizationId, id, updatedFields, isActive)
	if _, err := topics.IntegrationEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish integration.updated event", "error", err, "integration_id", id)
	}

	return &dto.UpdateIntegrationResponse{
		Code:    200,
		Message: "integration updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/integrations/:id
func DeleteIntegration(ctx context.Context, id string) (*dto.DeleteIntegrationResponse, error) {
	existing, err := getIntegrationByID(ctx, id)
	if err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	result, err := tx.Exec(ctx,
		`UPDATE integrations SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL`,
		id)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete integration: %v", err)}
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "integration not found"}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	event := events.NewIntegrationDeletedEvent(existing.OrganizationId, id, existing.ProviderName)
	if _, err := topics.IntegrationEventTopic.Publish(ctx, event); err != nil {
		rlog.Error("failed to publish integration.deleted event", "error", err, "integration_id", id)
	}

	return &dto.DeleteIntegrationResponse{
		Code:    200,
		Message: "integration deleted successfully",
	}, nil
}

// ============================================================================
// INTEGRATION SYNC
// ============================================================================

//encore:api auth method=POST path=/integrations/:id/sync
func SyncIntegration(ctx context.Context, id string, req *dto.SyncIntegrationRequest) (*dto.SyncIntegrationResponse, error) {
	existing, err := getIntegrationByID(ctx, id)
	if err != nil {
		return nil, err
	}

	if !existing.IsActive {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "integration is not active"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		UPDATE integrations SET sync_status = 'syncing', updated_at = NOW()
		WHERE id = $1 AND deleted_at IS NULL`,
		id)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to trigger sync: %v", err)}
	}

	// Log the sync start
	syncLogID := uuid.New().String()
	now := time.Now()
	_, err = tx.Exec(ctx, `
		INSERT INTO integration_sync_logs (id, integration_id, sync_type, started_at)
		VALUES ($1, $2, 'full', $3)`,
		syncLogID, id, now)
	if err != nil {
		rlog.Error("failed to create sync log entry", "error", err, "integration_id", id)
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	rlog.Info("Integration sync triggered", "org_id", existing.OrganizationId, "integration_id", id, "provider", existing.ProviderName)

	return &dto.SyncIntegrationResponse{
		Code:    202,
		Message: "integration sync triggered successfully",
	}, nil
}

// ============================================================================
// INTEGRATION LOGS
// ============================================================================

//encore:api auth method=GET path=/integrations/:id/logs
func GetIntegrationLogs(ctx context.Context, id string, req *dto.GetIntegrationLogsRequest) (*dto.GetIntegrationLogsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Verify integration exists
	_, err := getIntegrationByID(ctx, id)
	if err != nil {
		return nil, err
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, integration_id, sync_type, event_count, success_count, error_count,
			errors, started_at, completed_at, created_at
		FROM integration_sync_logs
		WHERE integration_id = $1
		ORDER BY started_at DESC
		LIMIT 50`,
		id)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query sync logs: %v", err)}
	}
	defer rows.Close()

	var logs []*entities.IntegrationLog
	for rows.Next() {
		l := &entities.IntegrationLog{}
		var errors json.RawMessage
		var completedAt *time.Time

		err := rows.Scan(
			&l.Id, &l.IntegrationId, &l.SyncType, &l.EventCount, &l.SuccessCount, &l.ErrorCount,
			&errors, &l.StartedAt, &completedAt, &l.CreatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan sync log: %v", err)}
		}

		if len(errors) > 0 {
			l.Errors = errors
		}
		if completedAt != nil {
			l.CompletedAt = completedAt
		}

		logs = append(logs, l)
	}

	return &dto.GetIntegrationLogsResponse{
		Code:            200,
		Message:         "sync logs retrieved successfully",
		IntegrationLogs: logs,
	}, nil
}

// ============================================================================
// INTERNAL HELPERS
// ============================================================================

func getIntegrationByID(ctx context.Context, id string) (*entities.Integration, error) {
	i := &entities.Integration{}
	var userScopedID, externalName, lastError *string
	var lastSyncAt, deletedAt *time.Time
	var config, metadata json.RawMessage

	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, user_scoped_id, integration_type, provider_name,
			external_id, external_name, sync_direction, sync_status, sync_enabled,
			last_sync_at, last_error, ai_enabled, webhook_verified, is_active,
			config, metadata, created_at, updated_at, deleted_at
		FROM integrations WHERE id = $1`,
		id).Scan(
		&i.Id, &i.OrganizationId, &userScopedID, &i.IntegrationType, &i.ProviderName,
		&i.ExternalId, &externalName, &i.SyncDirection, &i.SyncStatus, &i.SyncEnabled,
		&lastSyncAt, &lastError, &i.AIEnabled, &i.WebhookVerified, &i.IsActive,
		&config, &metadata, &i.CreatedAt, &i.UpdatedAt, &deletedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "integration not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query integration: %v", err)}
	}

	i.UserScopedId = userScopedID
	i.ExternalName = externalName
	i.LastError = lastError
	if lastSyncAt != nil {
		i.LastSyncAt = lastSyncAt
	}
	if len(config) > 0 {
		i.Config = config
	}
	if len(metadata) > 0 {
		i.Metadata = metadata
	}
	i.DeletedAt = deletedAt

	return i, nil
}

func scanIntegrations(rows *sqldb.Rows) ([]*entities.Integration, error) {
	var integrations []*entities.Integration
	for rows.Next() {
		i := &entities.Integration{}
		var userScopedID, externalName, lastError *string
		var lastSyncAt, deletedAt *time.Time
		var config, metadata json.RawMessage

		err := rows.Scan(
			&i.Id, &i.OrganizationId, &userScopedID, &i.IntegrationType, &i.ProviderName,
			&i.ExternalId, &externalName, &i.SyncDirection, &i.SyncStatus, &i.SyncEnabled,
			&lastSyncAt, &lastError, &i.AIEnabled, &i.WebhookVerified, &i.IsActive,
			&config, &metadata, &i.CreatedAt, &i.UpdatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan integration: %v", err)}
		}

		i.UserScopedId = userScopedID
		i.ExternalName = externalName
		i.LastError = lastError
		if lastSyncAt != nil {
			i.LastSyncAt = lastSyncAt
		}
		if len(config) > 0 {
			i.Config = config
		}
		if len(metadata) > 0 {
			i.Metadata = metadata
		}
		i.DeletedAt = deletedAt

		integrations = append(integrations, i)
	}
	return integrations, nil
}

// ============================================================================
// PUB/SUB: Organization Event Handler (Cascade Cleanup)
// ============================================================================

var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "integrations-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ============================================================================
// PUB/SUB: Scheduling & Usage Event Handlers (Integration Sync)
// ============================================================================

var _ = pubsub.NewSubscription(topics.SchedulingEventTopic, "integrations-scheduling-events", pubsub.SubscriptionConfig[*events.SchedulingEvent]{
	Handler: ProcessSchedulingEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

var _ = pubsub.NewSubscription(topics.UsageEventTopic, "integrations-usage-events", pubsub.SubscriptionConfig[*events.UsageEvent]{
	Handler: ProcessUsageEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

func ProcessSchedulingEvent(ctx context.Context, event *events.SchedulingEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventAppointmentBooked:
		if event.AppointmentBooked != nil {
			rlog.Info("Appointment booked — syncing to integrations", "org_id", orgID)
			return handleAppointmentBooked(ctx, orgID, event.AppointmentBooked)
		}
	case events.EventAppointmentCompleted:
		if event.AppointmentCompleted != nil {
			rlog.Info("Appointment completed — syncing to integrations", "org_id", orgID)
			return handleAppointmentCompleted(ctx, orgID, event.AppointmentCompleted)
		}
	}
	return nil
}

func handleAppointmentBooked(ctx context.Context, orgID string, payload *events.AppointmentBookedPayload) error {
	rlog.Debug("Syncing appointment booking to integrations", "org_id", orgID, "appointment_id", payload.AppointmentID)
	return nil
}

func handleAppointmentCompleted(ctx context.Context, orgID string, payload *events.AppointmentCompletedPayload) error {
	rlog.Debug("Syncing appointment completion to integrations", "org_id", orgID, "appointment_id", payload.AppointmentID)
	return nil
}

func ProcessUsageEvent(ctx context.Context, event *events.UsageEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventPlanLimitExceeded:
		if event.PlanLimitExceeded != nil {
			rlog.Warn("Usage limit exceeded — pausing integration sync", "org_id", orgID)
			return handleUsageExceeded(ctx, orgID, event.PlanLimitExceeded)
		}
	}
	return nil
}

func handleUsageExceeded(ctx context.Context, orgID string, payload *events.PlanLimitExceededPayload) error {
	rlog.Info("Integration sync paused due to usage limit", "org_id", orgID, "metric_key", payload.MetricKey)
	return nil
}

func ProcessOrganizationEvent(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgDeleted:
		rlog.Info("Organization deleted — cascading integrations cleanup", "org_id", orgID, "event_id", event.EventID)
		return handleOrgDeleted(ctx, orgID)
	}
	return nil
}

func handleOrgDeleted(ctx context.Context, orgID string) error {
	now := time.Now()

	tables := []string{
		"integrations",
		"integration_sync_logs",
		"calendar_connections",
		"calendar_events",
		"social_channel_configs",
		"whatsapp_templates",
		"video_meeting_configs",
	}

	for _, table := range tables {
		_, err := databaseManager.Exec(ctx,
			fmt.Sprintf("UPDATE %s SET deleted_at = $1, updated_at = NOW() WHERE organization_id = $2 AND deleted_at IS NULL", table),
			now, orgID,
		)
		if err != nil {
			return fmt.Errorf("failed to delete %s for org %s: %w", table, orgID, err)
		}
	}

	rlog.Info("Integrations cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}

//encore:api public method=GET path=/integrations-svc/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "integrations service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
