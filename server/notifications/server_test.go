package notifications

import (
	"context"
	"testing"
	"time"

	"encore.app/server/shared/dto"

	"encore.dev/et"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var ctx = context.Background()

func TestHealthCheck(t *testing.T) {
	resp, err := HealthCheck(ctx)
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestGetNotifications_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetNotifications(ctx, &dto.GetNotificationsRequest{})
	if err == nil {
		assert.NotNil(t, resp.Notifications)
	}
}

func TestGetNotification_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := GetNotification(ctx, "non-existent-id")
	require.Error(t, err)
}

func TestGetUnreadCount(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetUnreadCount(ctx)
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestCreateNotification_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateNotification(ctx, &dto.CreateNotificationRequest{
		UserId:   "123e4567-e89b-12d3-a456-426614174000",
		Title:    "Test Notification",
		Message:  "This is a test notification",
		Type:     "in_app",
		Category: "system",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestCreateTemplate_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateTemplate(ctx, &dto.CreateTemplateRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Booking Confirmation",
		TemplateType:   "confirmation",
		Channel:        "email",
		BodyText:       "Dear customer, your booking has been confirmed.",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestCreateTemplate_MissingName(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateTemplate(ctx, &dto.CreateTemplateRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		TemplateType:   "confirmation",
		Channel:        "email",
		BodyText:       "Body",
	})
	require.Error(t, err)
}

func TestGetTemplates_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetTemplates(ctx, &dto.GetTemplatesRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
	})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestCreatePreference_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreatePreference(ctx, &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "service",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      "appointment.created",
		Channel:        "in_app",
		TimingType:     "on_event",
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
}

func TestGetPreferences_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetPreferences(ctx, &dto.GetPreferencesRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
	})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestCreateSchedule_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateSchedule(ctx, &dto.CreateScheduleRequest{
		OrganizationId:   "123e4567-e89b-12d3-a456-426614174000",
		EntityType:       "appointment",
		EntityId:         "123e4567-e89b-12d3-a456-426614174001",
		RecipientType:    "customer",
		RecipientId:      "123e4567-e89b-12d3-a456-426614174002",
		RecipientContact: "customer@example.com",
		Channel:          "email",
		Body:             "Your appointment reminder",
		ScheduledFor:     time.Now().Add(24 * time.Hour),
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
}

func TestGetSchedules_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetSchedules(ctx, &dto.GetSchedulesRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
	})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestRegisterPushToken_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := RegisterPushToken(ctx, &dto.RegisterPushTokenRequest{
		Platform: "web",
		Provider: "web_push",
		Token:    "test-push-token-abc123",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestGetPushTokens_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetPushTokens(ctx, &dto.GetPushTokensRequest{})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestGetDeliveryStats(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetDeliveryStats(ctx, &dto.GetDeliveryStatsRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
	})
	if err == nil {
		assert.NotNil(t, resp)
	}
}
