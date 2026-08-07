package dto_test

import (
	"encoding/json"
	"testing"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// ============================================================================
// ANALYTICS EVENTS
// ============================================================================

func TestTrackAnalyticsEventRequest_Valid(t *testing.T) {
	req := &dto.TrackAnalyticsEventRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EventType:      "page_view",
		EventCategory:  "engagement",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestTrackAnalyticsEventRequest_MissingOrg(t *testing.T) {
	req := &dto.TrackAnalyticsEventRequest{
		EventType:     "page_view",
		EventCategory: "engagement",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestTrackAnalyticsEventRequest_MissingEventType(t *testing.T) {
	req := &dto.TrackAnalyticsEventRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EventCategory:  "engagement",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestTrackAnalyticsEventRequest_InvalidCategory(t *testing.T) {
	req := &dto.TrackAnalyticsEventRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EventType:      "page_view",
		EventCategory:  "invalid_category",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestTrackAnalyticsEventRequest_AllValidCategories(t *testing.T) {
	categories := []string{
		"booking", "payment", "engagement", "ai", "system",
		"social", "auth", "subscription", "notification", "integration",
	}
	for _, cat := range categories {
		t.Run(cat, func(t *testing.T) {
			req := &dto.TrackAnalyticsEventRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				EventType:      "test_event",
				EventCategory:  cat,
			}
			assert.NoError(t, shared.ValidateStruct(req), "category %q should be valid", cat)
		})
	}
}

// ============================================================================
// INCREMENT USAGE
// ============================================================================

func TestIncrementUsageRequest_Valid(t *testing.T) {
	req := &dto.IncrementUsageRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		MetricKey:      "api_calls",
		Increment:      1,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestIncrementUsageRequest_ZeroIncrement(t *testing.T) {
	req := &dto.IncrementUsageRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		MetricKey:      "api_calls",
		Increment:      0,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestIncrementUsageRequest_NegativeIncrement(t *testing.T) {
	req := &dto.IncrementUsageRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		MetricKey:      "api_calls",
		Increment:      -10,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// AUDIT LOGS
// ============================================================================

func TestCreateAuditLogRequest_Valid(t *testing.T) {
	req := &dto.CreateAuditLogRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Action:         "create",
		EntityType:     "booking",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAuditLogRequest_InvalidAction(t *testing.T) {
	req := &dto.CreateAuditLogRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Action:         "invalid_action",
		EntityType:     "booking",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAuditLogRequest_AllValidActions(t *testing.T) {
	actions := []string{
		"create", "update", "delete", "view", "export",
		"login", "logout", "invite", "revoke", "approve", "reject",
	}
	for _, action := range actions {
		t.Run(action, func(t *testing.T) {
			req := &dto.CreateAuditLogRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				Action:         action,
				EntityType:     "test",
				EntityId:       "123e4567-e89b-12d3-a456-426614174001",
			}
			assert.NoError(t, shared.ValidateStruct(req), "action %q should be valid", action)
		})
	}
}

// ============================================================================
// HEALTH SNAPSHOTS
// ============================================================================

func TestRecordHealthSnapshotRequest_Valid(t *testing.T) {
	req := &dto.RecordHealthSnapshotRequest{
		ServiceName: "authentication",
		Status:      "healthy",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestRecordHealthSnapshotRequest_InvalidStatus(t *testing.T) {
	req := &dto.RecordHealthSnapshotRequest{
		ServiceName: "authentication",
		Status:      "unknown",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestRecordHealthSnapshotRequest_AllValidStatuses(t *testing.T) {
	statuses := []string{"healthy", "degraded", "down"}
	for _, status := range statuses {
		t.Run(status, func(t *testing.T) {
			req := &dto.RecordHealthSnapshotRequest{
				ServiceName: "test-service",
				Status:      status,
			}
			assert.NoError(t, shared.ValidateStruct(req), "status %q should be valid", status)
		})
	}
}

// ============================================================================
// FEATURE USAGE
// ============================================================================

func TestTrackFeatureUsageRequest_Valid(t *testing.T) {
	req := &dto.TrackFeatureUsageRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		FeatureKey:     "ai_booking",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestTrackFeatureUsageRequest_MissingOrg(t *testing.T) {
	req := &dto.TrackFeatureUsageRequest{
		FeatureKey: "ai_booking",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestTrackFeatureUsageRequest_MissingKey(t *testing.T) {
	req := &dto.TrackFeatureUsageRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// DAILY METRICS
// ============================================================================

func TestUpsertDailyMetricRequest_Valid(t *testing.T) {
	req := &dto.UpsertDailyMetricRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		MetricDate:     "2024-01-15",
		Metrics:        json.RawMessage(`{"total_bookings": 5}`),
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestUpsertDailyMetricRequest_MissingDate(t *testing.T) {
	req := &dto.UpsertDailyMetricRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Metrics:        json.RawMessage(`{"total_bookings": 5}`),
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpsertDailyMetricRequest_MissingMetrics(t *testing.T) {
	req := &dto.UpsertDailyMetricRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		MetricDate:     "2024-01-15",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// AI BOOKING ANALYTICS
// ============================================================================

func TestUpsertAiBookingAnalyticsRequest_Valid(t *testing.T) {
	req := &dto.UpsertAiBookingAnalyticsRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Channel:        "whatsapp",
		MetricDate:     "2024-01-15",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestUpsertAiBookingAnalyticsRequest_MissingChannel(t *testing.T) {
	req := &dto.UpsertAiBookingAnalyticsRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		MetricDate:     "2024-01-15",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpsertAiBookingAnalyticsRequest_MissingDate(t *testing.T) {
	req := &dto.UpsertAiBookingAnalyticsRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Channel:        "whatsapp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// RESPONSE JSON SERIALIZATION
// ============================================================================

func TestHealthCheckResponse_JSON(t *testing.T) {
	resp := &dto.HealthCheckResponse{
		Code:    200,
		Message: "system status: healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "db_connections", Status: "healthy", Details: "5 active connections"},
			{CheckName: "table_bloat", Status: "healthy", Details: "0 tables with >20% dead tuples"},
		},
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.HealthCheckResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.Message, decoded.Message)
	assert.Len(t, decoded.Checks, 2)
}

func TestIncrementUsageResponse_JSON(t *testing.T) {
	limit := 1000
	resp := &dto.IncrementUsageResponse{
		Code:        200,
		Message:     "usage incremented successfully",
		NewValue:    501,
		PlanLimit:   &limit,
		IsHardLimit: true,
		Allowed:     true,
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.IncrementUsageResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.NewValue, decoded.NewValue)
	assert.Equal(t, *resp.PlanLimit, *decoded.PlanLimit)
	assert.True(t, decoded.IsHardLimit)
	assert.True(t, decoded.Allowed)
}

func TestUsageMetricResponse_UtilizationCalculation(t *testing.T) {
	limit := 100
	resp := dto.UsageMetricResponse{
		MetricKey:    "api_calls",
		CurrentValue: 75,
		PlanLimit:    &limit,
	}

	if resp.PlanLimit != nil && *resp.PlanLimit > 0 {
		resp.UtilizationPct = float64(resp.CurrentValue) / float64(*resp.PlanLimit) * 100
	}

	assert.Equal(t, 75.0, resp.UtilizationPct)
}

func TestUsageMetricResponse_NoLimit(t *testing.T) {
	resp := dto.UsageMetricResponse{
		MetricKey:    "unlimited_metric",
		CurrentValue: 5000,
		PlanLimit:    nil,
	}

	if resp.PlanLimit != nil && *resp.PlanLimit > 0 {
		resp.UtilizationPct = float64(resp.CurrentValue) / float64(*resp.PlanLimit) * 100
	}

	assert.Equal(t, 0.0, resp.UtilizationPct)
}

// ============================================================================
// NULL FIELD OMISSION
// ============================================================================

func TestDailyMetricResponse_NullFieldsOmitted(t *testing.T) {
	metric := &dto.DailyMetricResponse{
		Id:              "1",
		OrganizationId:  "org-1",
		MetricDate:      "2024-01-15",
		TotalBookings:   10,
		GrossRevenue:    500.00,
		LocationId:      nil,
		StaffId:         nil,
		ServiceId:       nil,
		AiAvgConfidence: nil,
	}

	data, err := json.Marshal(metric)
	require.NoError(t, err)

	var decoded map[string]any
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.NotContains(t, decoded, "location_id")
	assert.NotContains(t, decoded, "staff_id")
	assert.NotContains(t, decoded, "service_id")
	assert.NotContains(t, decoded, "ai_avg_confidence")
}

func TestAnalyticsEventResponse_NullFieldsOmitted(t *testing.T) {
	event := &dto.AnalyticsEventResponse{
		Id:             "1",
		OrganizationId: "org-1",
		EventType:      "page_view",
		EventCategory:  "engagement",
		CreatedAt:      "2024-01-15T10:00:00Z",
		EntityType:     nil,
		EntityId:       nil,
		ActorType:      nil,
		ActorId:        nil,
	}

	data, err := json.Marshal(event)
	require.NoError(t, err)

	var decoded map[string]any
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.NotContains(t, decoded, "entity_type")
	assert.NotContains(t, decoded, "entity_id")
	assert.NotContains(t, decoded, "actor_type")
	assert.NotContains(t, decoded, "actor_id")
}

func TestAuditLogResponse_NullFieldsOmitted(t *testing.T) {
	log := &dto.AuditLogResponse{
		Id:             "1",
		OrganizationId: strPtr("org-1"),
		Action:         "create",
		EntityType:     "booking",
		EntityId:       "booking-1",
		CreatedAt:      "2024-01-15T10:00:00Z",
		UserId:         nil,
		IpAddress:      nil,
		UserAgent:      nil,
		SessionId:      nil,
		RequestId:      nil,
	}

	data, err := json.Marshal(log)
	require.NoError(t, err)

	var decoded map[string]any
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.NotContains(t, decoded, "user_id")
	assert.NotContains(t, decoded, "ip_address")
	assert.NotContains(t, decoded, "user_agent")
	assert.NotContains(t, decoded, "session_id")
	assert.NotContains(t, decoded, "request_id")
}

func TestHealthSnapshotResponse_NullFieldsOmitted(t *testing.T) {
	snapshot := &dto.HealthSnapshotResponse{
		Id:           "1",
		ServiceName:  "auth",
		Status:       "healthy",
		MeasuredAt:   "2024-01-15T10:00:00Z",
		LatencyP50Ms: nil,
		LatencyP95Ms: nil,
		LatencyP99Ms: nil,
		ErrorRatePct: nil,
		ActiveConns:  nil,
	}

	data, err := json.Marshal(snapshot)
	require.NoError(t, err)

	var decoded map[string]any
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.NotContains(t, decoded, "latency_p50_ms")
	assert.NotContains(t, decoded, "latency_p95_ms")
	assert.NotContains(t, decoded, "latency_p99_ms")
	assert.NotContains(t, decoded, "error_rate_pct")
	assert.NotContains(t, decoded, "active_conns")
}

// ============================================================================
// TEST HELPERS
// ============================================================================

func strPtr(s string) *string {
	return &s
}
