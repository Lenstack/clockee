package agents

import (
	"context"
	"testing"

	"encore.app/server/shared"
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

func TestGetAgents_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetAgents(ctx, &dto.GetAgentsRequest{
		PageRequest: shared.PageRequest{Limit: 20},
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetAgent_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := GetAgent(ctx, "non-existent-agent", &dto.GetAgentRequest{})
	require.Error(t, err)
}

func TestCreateAgent_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "Booking Assistant",
		Description:    "Helps customers book appointments",
		Type:           "booking",
		Provider:       "google",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
	assert.NotEmpty(t, resp.AgentID)
}

func TestCreateAgent_MissingName(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Description:    "No name agent",
		Type:           "booking",
		Provider:       "google",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.Error(t, err)
}

func TestCreateAgent_MissingProvider(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "No Provider Agent",
		Description:    "Missing provider field",
		Type:           "booking",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.Error(t, err)
}

func TestUpdateAgent_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "Original Name",
		Type:           "booking",
		Provider:       "google",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.NoError(t, err)

	newName := "Updated Agent Name"
	resp, err := UpdateAgent(ctx, createResp.AgentID, &dto.UpdateAgentRequest{
		Name: newName,
	})
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestDeleteAgent_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "Delete Me",
		Type:           "booking",
		Provider:       "google",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.NoError(t, err)

	resp, err := DeleteAgent(ctx, createResp.AgentID)
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestCreateKnowledgeSource_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	agentResp, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "Knowledge Agent",
		Type:           "booking",
		Provider:       "google",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.NoError(t, err)

	resp, err := CreateKnowledgeSource(ctx, agentResp.AgentID, &dto.CreateKnowledgeSourceRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "FAQ Document",
		Type:           "text",
		RawContent:     "FAQ content here",
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
}

func TestGetKnowledgeSources_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	agentResp, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "KS Agent",
		Type:           "booking",
		Provider:       "google",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.NoError(t, err)

	resp, err := GetKnowledgeSources(ctx, agentResp.AgentID, &dto.GetKnowledgeSourcesRequest{
		PageRequest: shared.PageRequest{Limit: 20},
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestCreateConversationFlow_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	agentResp, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "Flow Agent",
		Type:           "booking",
		Provider:       "google",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.NoError(t, err)

	resp, err := CreateConversationFlow(ctx, agentResp.AgentID, &dto.CreateConversationFlowRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "Booking Flow",
		Description:    "Handles appointment booking",
		TriggerIntent:  "book_appointment",
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
}

func TestCreateResponseTemplate_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	agentResp, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "Template Agent",
		Type:           "booking",
		Provider:       "google",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.NoError(t, err)

	resp, err := CreateResponseTemplate(ctx, agentResp.AgentID, &dto.CreateResponseTemplateRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Intent:         "greeting",
		Template:       "Hello! How can I help you today?",
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
}

func TestCreateFallbackRule_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	agentResp, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "Fallback Agent",
		Type:           "booking",
		Provider:       "google",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.NoError(t, err)

	resp, err := CreateFallbackRule(ctx, agentResp.AgentID, &dto.CreateFallbackRuleRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Condition:      "unknown_intent",
		Action:         "escalate",
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
}

func TestGetAgentMetrics_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	agentResp, err := CreateAgent(ctx, &dto.CreateAgentRequest{
		OrganizationID: "00000000-0000-0000-0000-000000000001",
		Name:           "Metrics Agent",
		Type:           "booking",
		Provider:       "google",
		ModelName:      "gemini-2.0-flash",
		APIKey:         "test-key",
	})
	require.NoError(t, err)

	resp, err := GetAgentMetrics(ctx, agentResp.AgentID, &dto.GetAgentMetricsRequest{
		PageRequest: shared.PageRequest{Limit: 20},
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}
