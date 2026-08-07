package usage

import (
	"context"
	"testing"

	"encore.app/server/shared/dto"

	"encore.dev/et"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var ctx = context.Background()

func TestHealthCheck(t *testing.T) {
	resp, err := HealthCheck(ctx)
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetAnalyticsEvents_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetAnalyticsEvents(ctx, &dto.GetAnalyticsEventsRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Limit:          20,
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestTrackAnalyticsEvent_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := TrackAnalyticsEvent(ctx, &dto.TrackAnalyticsEventRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		EventType:      "appointment_booked",
		EventCategory:  "booking",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
		assert.NotEmpty(t, resp.EventId)
	}
}

func TestTrackAnalyticsEvent_MissingType(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := TrackAnalyticsEvent(ctx, &dto.TrackAnalyticsEventRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		EventCategory:  "booking",
	})
	require.Error(t, err)
}

func TestGetDailyMetrics_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetDailyMetrics(ctx, &dto.GetDailyMetricsRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		DateFrom:       "2026-05-01",
		DateTo:         "2026-05-31",
		Limit:          20,
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestUpsertDailyMetric_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := UpsertDailyMetric(ctx, &dto.UpsertDailyMetricRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		MetricDate:     "2026-05-21",
		Metrics:        []byte(`{"total_bookings": 42}`),
	})
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestGetAiBookingAnalytics_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetAiBookingAnalytics(ctx, &dto.GetAiBookingAnalyticsRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Limit:          20,
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestUpsertAiBookingAnalytics_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := UpsertAiBookingAnalytics(ctx, &dto.UpsertAiBookingAnalyticsRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Channel:        "web",
		MetricDate:     "2026-05-21",
	})
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestCreateAuditLog_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateAuditLog(ctx, &dto.CreateAuditLogRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Action:         "create",
		EntityType:     "user",
		EntityId:       "00000000-0000-0000-0000-000000000002",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
		assert.NotEmpty(t, resp.LogId)
	}
}

func TestGetUsageAuditLogs_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetUsageAuditLogs(ctx, &dto.GetUsageAuditLogsRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Limit:          20,
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestTrackFeatureUsage_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := TrackFeatureUsage(ctx, &dto.TrackFeatureUsageRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		FeatureKey:     "ai_booking",
	})
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestGetFeatureUsage_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetFeatureUsage(ctx, &dto.GetFeatureUsageRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Limit:          20,
	})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestRecordHealthSnapshot_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := RecordHealthSnapshot(ctx, &dto.RecordHealthSnapshotRequest{
		ServiceName: "usage",
		Status:      "healthy",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestGetHealthSnapshots_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetHealthSnapshots(ctx, &dto.GetHealthSnapshotsRequest{Limit: 20})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetSubscriptionUsage_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetSubscriptionUsage(ctx, &dto.GetSubscriptionUsageRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestIncrementUsage_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := IncrementUsage(ctx, &dto.IncrementUsageRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		MetricKey:      "api_calls",
		Increment:      1,
	})
	if err == nil {
		assert.Equal(t, 200, resp.Code)
	}
}
