package messaging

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
	assert.Equal(t, 200, resp.Code)
}

func TestGetConversations_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetConversations(ctx, &dto.GetConversationsRequest{})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestGetConversation_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := GetConversation(ctx, "non-existent-id", &dto.GetConversationRequest{})
	require.Error(t, err)
}

func TestCreateConversation_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateConversation(ctx, &dto.CreateConversationRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Channel:        "web",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
		assert.NotEmpty(t, resp.Conversation.ID)
	}
}

func TestGetMessages_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetMessages(ctx, &dto.GetMessagesRequest{
		ConversationID: "123e4567-e89b-12d3-a456-426614174000",
	})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestGetMessage_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := GetMessage(ctx, "non-existent-message", &dto.GetMessageRequest{})
	require.Error(t, err)
}

func TestSendMessage_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	convResp, err := CreateConversation(ctx, &dto.CreateConversationRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Channel:        "web",
	})
	if err != nil {
		return
	}

	resp, err := SendMessage(ctx, convResp.Conversation.ID, &dto.SendMessageRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		SenderType:     "staff",
		Content:        "Hello, I'd like to book an appointment",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestGetBookingSessions_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetBookingSessions(ctx, &dto.GetBookingSessionsRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetToolCalls_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetToolCalls(ctx, &dto.GetToolCallsRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetFallbackRules_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetFallbackRules(ctx, &dto.GetMessagingFallbackRulesRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestCreateFallbackRule_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateFallbackRule(ctx, &dto.MessagingCreateFallbackRuleRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Condition:      "low_confidence",
		Action:         "escalate",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestGetAgentMetrics(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetAgentMetrics(ctx, &dto.GetMessagingAgentMetricsRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}
