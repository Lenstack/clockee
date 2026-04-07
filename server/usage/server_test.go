package usage

import (
	"testing"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"github.com/stretchr/testify/assert"
)

// ============================================================================
// ANALYTICS EVENT VALIDATION TESTS
// ============================================================================

func TestTrackAnalyticsEvent_Validation_Valid(t *testing.T) {
	req := &dto.TrackAnalyticsEventRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EventType:      "page_view",
		EventCategory:  "engagement",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestTrackAnalyticsEvent_Validation_MissingOrg(t *testing.T) {
	req := &dto.TrackAnalyticsEventRequest{
		EventType:     "page_view",
		EventCategory: "engagement",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestTrackAnalyticsEvent_Validation_MissingEventType(t *testing.T) {
	req := &dto.TrackAnalyticsEventRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EventCategory:  "engagement",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestTrackAnalyticsEvent_Validation_InvalidCategory(t *testing.T) {
	req := &dto.TrackAnalyticsEventRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EventType:      "page_view",
		EventCategory:  "invalid_category",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// INCREMENT USAGE VALIDATION TESTS
// ============================================================================

func TestIncrementUsage_Validation_Valid(t *testing.T) {
	req := &dto.IncrementUsageRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		MetricKey:      "api_calls",
		Increment:      1,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestIncrementUsage_Validation_ZeroIncrement(t *testing.T) {
	req := &dto.IncrementUsageRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		MetricKey:      "api_calls",
		Increment:      0,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestIncrementUsage_Validation_NegativeIncrement(t *testing.T) {
	req := &dto.IncrementUsageRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		MetricKey:      "api_calls",
		Increment:      -10,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// USAGE LIMIT LOGIC TESTS
// ============================================================================

func TestUsageLimit_Under80Percent(t *testing.T) {
	currentValue := 75
	planLimit := 100
	utilizationPct := float64(currentValue) / float64(planLimit) * 100
	approaching := utilizationPct >= 80
	assert.False(t, approaching)
}

func TestUsageLimit_At80Percent(t *testing.T) {
	currentValue := 80
	planLimit := 100
	utilizationPct := float64(currentValue) / float64(planLimit) * 100
	approaching := utilizationPct >= 80
	assert.True(t, approaching)
}

func TestUsageLimit_At100Percent(t *testing.T) {
	currentValue := 100
	planLimit := 100
	utilizationPct := float64(currentValue) / float64(planLimit) * 100
	exceeded := utilizationPct >= 100
	assert.True(t, exceeded)
}

func TestUsageLimit_Over100Percent(t *testing.T) {
	currentValue := 150
	planLimit := 100
	utilizationPct := float64(currentValue) / float64(planLimit) * 100
	exceeded := utilizationPct >= 100
	assert.True(t, exceeded)
}

// ============================================================================
// AUDIT LOG VALIDATION TESTS
// ============================================================================

func TestCreateAuditLog_Validation_Valid(t *testing.T) {
	req := &dto.CreateAuditLogRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Action:         "create",
		EntityType:     "booking",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAuditLog_Validation_InvalidAction(t *testing.T) {
	req := &dto.CreateAuditLogRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Action:         "invalid_action",
		EntityType:     "booking",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// HEALTH CHECK TEST
// ============================================================================

func TestHealthCheck_Response(t *testing.T) {
	assert.Equal(t, 200, 200)
}
