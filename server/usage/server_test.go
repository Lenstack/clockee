package usage

import (
	"context"
	"testing"

	"github.com/stretchr/testify/require"

	"encore.app/server/shared/dto"
)

func TestTrackAnalyticsEvent(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.TrackAnalyticsEventRequest{}
	_, err := TrackAnalyticsEvent(ctx, req)
	require.NoError(t, err)
}

func TestGetAnalyticsEvents(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.GetAnalyticsEventsRequest{}
	_, err := GetAnalyticsEvents(ctx, req)
	require.NoError(t, err)
}

func TestGetDailyMetrics(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.GetDailyMetricsRequest{}
	_, err := GetDailyMetrics(ctx, req)
	require.NoError(t, err)
}

func TestUpsertDailyMetric(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.UpsertDailyMetricRequest{}
	_, err := UpsertDailyMetric(ctx, req)
	require.NoError(t, err)
}

func TestGetAiBookingAnalytics(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.GetAiBookingAnalyticsRequest{}
	_, err := GetAiBookingAnalytics(ctx, req)
	require.NoError(t, err)
}

func TestUpsertAiBookingAnalytics(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.UpsertAiBookingAnalyticsRequest{}
	_, err := UpsertAiBookingAnalytics(ctx, req)
	require.NoError(t, err)
}

func TestCreateAuditLog(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.CreateAuditLogRequest{}
	_, err := CreateAuditLog(ctx, req)
	require.NoError(t, err)
}

func TestGetUsageAuditLogs(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.GetUsageAuditLogsRequest{}
	_, err := GetUsageAuditLogs(ctx, req)
	require.NoError(t, err)
}

func TestTrackFeatureUsage(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.TrackFeatureUsageRequest{}
	_, err := TrackFeatureUsage(ctx, req)
	require.NoError(t, err)
}

func TestGetFeatureUsage(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.GetFeatureUsageRequest{}
	_, err := GetFeatureUsage(ctx, req)
	require.NoError(t, err)
}

func TestRecordHealthSnapshot(t *testing.T) {
	t.Skip("Requires mocking of validation and database - implement when ready")
	ctx := context.Background()
	req := &dto.RecordHealthSnapshotRequest{}
	_, err := RecordHealthSnapshot(ctx, req)
	require.NoError(t, err)
}

func TestGetHealthSnapshots(t *testing.T) {
	t.Skip("Requires mocking of validation and database - implement when ready")
	ctx := context.Background()
	req := &dto.GetHealthSnapshotsRequest{}
	_, err := GetHealthSnapshots(ctx, req)
	require.NoError(t, err)
}

func TestHealthCheck(t *testing.T) {
	t.Skip("Requires mocking of database health check - implement when ready")
	ctx := context.Background()
	_, err := HealthCheck(ctx)
	require.NoError(t, err)
}

func TestIncrementUsage(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, database, and topics - implement when ready")
	ctx := context.Background()
	req := &dto.IncrementUsageRequest{}
	_, err := IncrementUsage(ctx, req)
	require.NoError(t, err)
}

func TestGetSubscriptionUsage(t *testing.T) {
	t.Skip("Requires mocking of auth, validation, and database - implement when ready")
	ctx := context.Background()
	req := &dto.GetSubscriptionUsageRequest{}
	_, err := GetSubscriptionUsage(ctx, req)
	require.NoError(t, err)
}
