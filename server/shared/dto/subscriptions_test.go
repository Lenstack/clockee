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
// UPDATE PLAN
// ============================================================================

func TestUpdatePlanRequest_Valid(t *testing.T) {
	name := "Pro Plan"
	price := 29.99
	req := &dto.UpdatePlanRequest{
		Name:  &name,
		Price: &price,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestUpdatePlanRequest_ValidBillingCycles(t *testing.T) {
	cycles := []string{"monthly", "yearly", "weekly", "daily"}
	for _, cycle := range cycles {
		t.Run(cycle, func(t *testing.T) {
			req := &dto.UpdatePlanRequest{
				BillingCycle: &cycle,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestUpdatePlanRequest_InvalidBillingCycle(t *testing.T) {
	cycle := "biweekly"
	req := &dto.UpdatePlanRequest{
		BillingCycle: &cycle,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePlanRequest_NegativePrice(t *testing.T) {
	price := -10.00
	req := &dto.UpdatePlanRequest{
		Price: &price,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePlanRequest_ZeroPrice(t *testing.T) {
	price := 0.00
	req := &dto.UpdatePlanRequest{
		Price: &price,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestUpdatePlanRequest_NegativeIntervalCount(t *testing.T) {
	count := -1
	req := &dto.UpdatePlanRequest{
		IntervalCount: &count,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePlanRequest_NegativeFreeTrialDays(t *testing.T) {
	days := -1
	req := &dto.UpdatePlanRequest{
		FreeTrialDays: &days,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePlanRequest_ZeroFreeTrialDays(t *testing.T) {
	days := 0
	req := &dto.UpdatePlanRequest{
		FreeTrialDays: &days,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestUpdatePlanRequest_NameTooLong(t *testing.T) {
	name := string(make([]byte, 101))
	req := &dto.UpdatePlanRequest{
		Name: &name,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePlanRequest_Empty(t *testing.T) {
	req := &dto.UpdatePlanRequest{}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// GET SUBSCRIPTION
// ============================================================================

func TestGetSubscriptionRequest_Valid(t *testing.T) {
	req := &dto.GetSubscriptionRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestGetSubscriptionRequest_MissingOrg(t *testing.T) {
	req := &dto.GetSubscriptionRequest{}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestGetSubscriptionRequest_InvalidOrgUUID(t *testing.T) {
	req := &dto.GetSubscriptionRequest{
		OrganizationId: "not-a-uuid",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE KNOWLEDGE SOURCE
// ============================================================================

func TestCreateKnowledgeSourceRequest_Valid(t *testing.T) {
	req := &dto.CreateKnowledgeSourceRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "FAQ Document",
		Type:           "text",
		RawContent:     "This is some content",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateKnowledgeSourceRequest_MissingOrg(t *testing.T) {
	req := &dto.CreateKnowledgeSourceRequest{
		Name:       "FAQ Document",
		Type:       "text",
		RawContent: "This is some content",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateKnowledgeSourceRequest_MissingName(t *testing.T) {
	req := &dto.CreateKnowledgeSourceRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Type:           "text",
		RawContent:     "This is some content",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateKnowledgeSourceRequest_MissingType(t *testing.T) {
	req := &dto.CreateKnowledgeSourceRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "FAQ Document",
		RawContent:     "This is some content",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateKnowledgeSourceRequest_ValidTypes(t *testing.T) {
	types := []string{"text", "url", "file", "faq", "manual", "database", "api_endpoint"}
	for _, typ := range types {
		t.Run(typ, func(t *testing.T) {
			req := &dto.CreateKnowledgeSourceRequest{
				OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
				Name:           "Test Source",
				Type:           typ,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateKnowledgeSourceRequest_InvalidType(t *testing.T) {
	req := &dto.CreateKnowledgeSourceRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "FAQ Document",
		Type:           "invalid_type",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE FALLBACK RULE
// ============================================================================

func TestCreateFallbackRuleRequest_Valid(t *testing.T) {
	req := &dto.CreateFallbackRuleRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Condition:      "low_confidence",
		Action:         "escalate",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateFallbackRuleRequest_MissingOrg(t *testing.T) {
	req := &dto.CreateFallbackRuleRequest{
		Condition: "low_confidence",
		Action:    "escalate",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateFallbackRuleRequest_MissingCondition(t *testing.T) {
	req := &dto.CreateFallbackRuleRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Action:         "escalate",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateFallbackRuleRequest_MissingAction(t *testing.T) {
	req := &dto.CreateFallbackRuleRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Condition:      "low_confidence",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateFallbackRuleRequest_ValidConditions(t *testing.T) {
	conditions := []string{
		"low_confidence", "unknown_intent", "multiple_intents",
		"error", "timeout", "max_turns_exceeded", "blocked_content",
	}
	for _, cond := range conditions {
		t.Run(cond, func(t *testing.T) {
			req := &dto.CreateFallbackRuleRequest{
				OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
				Condition:      cond,
				Action:         "escalate",
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateFallbackRuleRequest_InvalidCondition(t *testing.T) {
	req := &dto.CreateFallbackRuleRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Condition:      "invalid_condition",
		Action:         "escalate",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateFallbackRuleRequest_ValidActions(t *testing.T) {
	actions := []string{
		"escalate", "use_template", "request_clarification",
		"end_conversation", "retry", "transfer_to_agent",
	}
	for _, action := range actions {
		t.Run(action, func(t *testing.T) {
			req := &dto.CreateFallbackRuleRequest{
				OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
				Condition:      "low_confidence",
				Action:         action,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateFallbackRuleRequest_InvalidAction(t *testing.T) {
	req := &dto.CreateFallbackRuleRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Condition:      "low_confidence",
		Action:         "invalid_action",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE RESPONSE TEMPLATE
// ============================================================================

func TestCreateResponseTemplateRequest_Valid(t *testing.T) {
	req := &dto.CreateResponseTemplateRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Intent:         "greeting",
		Template:       "Hello! How can I help you?",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateResponseTemplateRequest_MissingOrg(t *testing.T) {
	req := &dto.CreateResponseTemplateRequest{
		Intent:   "greeting",
		Template: "Hello! How can I help you?",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateResponseTemplateRequest_MissingIntent(t *testing.T) {
	req := &dto.CreateResponseTemplateRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Template:       "Hello! How can I help you?",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateResponseTemplateRequest_MissingTemplate(t *testing.T) {
	req := &dto.CreateResponseTemplateRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Intent:         "greeting",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE AGENT
// ============================================================================

func TestCreateAgentRequest_Valid(t *testing.T) {
	req := &dto.CreateAgentRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Support Bot",
		Type:           "support",
		Status:         "active",
		Provider:       "openai",
		APIKey:         "sk-test-key",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAgentRequest_MissingOrg(t *testing.T) {
	req := &dto.CreateAgentRequest{
		Name:     "Support Bot",
		Type:     "support",
		Status:   "active",
		Provider: "openai",
		APIKey:   "sk-test-key",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAgentRequest_MissingName(t *testing.T) {
	req := &dto.CreateAgentRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Type:           "support",
		Status:         "active",
		Provider:       "openai",
		APIKey:         "sk-test-key",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAgentRequest_MissingType(t *testing.T) {
	req := &dto.CreateAgentRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Support Bot",
		Status:         "active",
		Provider:       "openai",
		APIKey:         "sk-test-key",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAgentRequest_MissingProvider(t *testing.T) {
	req := &dto.CreateAgentRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Support Bot",
		Type:           "support",
		Status:         "active",
		APIKey:         "sk-test-key",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAgentRequest_WithoutAPIKey(t *testing.T) {
	// APIKey has no required validation tag
	req := &dto.CreateAgentRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Support Bot",
		Type:           "support",
		Status:         "active",
		Provider:       "openai",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAgentRequest_ValidTypes(t *testing.T) {
	types := []string{
		"booking", "support", "followup", "reminder", "upsell",
		"review_request", "onboarding", "custom",
	}
	for _, typ := range types {
		t.Run(typ, func(t *testing.T) {
			req := &dto.CreateAgentRequest{
				OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
				Name:           "Test Agent",
				Type:           typ,
				Status:         "active",
				Provider:       "openai",
				APIKey:         "sk-test-key",
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateAgentRequest_InvalidType(t *testing.T) {
	req := &dto.CreateAgentRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Test Agent",
		Type:           "invalid_type",
		Status:         "active",
		Provider:       "openai",
		APIKey:         "sk-test-key",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAgentRequest_ValidProviders(t *testing.T) {
	providers := []string{"openai", "anthropic", "google", "mistral", "cohere", "custom"}
	for _, provider := range providers {
		t.Run(provider, func(t *testing.T) {
			req := &dto.CreateAgentRequest{
				OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
				Name:           "Test Agent",
				Type:           "support",
				Status:         "active",
				Provider:       provider,
				APIKey:         "sk-test-key",
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateAgentRequest_InvalidProvider(t *testing.T) {
	req := &dto.CreateAgentRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Test Agent",
		Type:           "support",
		Status:         "active",
		Provider:       "invalid_provider",
		APIKey:         "sk-test-key",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAgentRequest_ValidStatuses(t *testing.T) {
	statuses := []string{"active", "paused", "training", "error", "archived"}
	for _, status := range statuses {
		t.Run(status, func(t *testing.T) {
			req := &dto.CreateAgentRequest{
				OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
				Name:           "Test Agent",
				Type:           "support",
				Provider:       "openai",
				APIKey:         "sk-test-key",
				Status:         status,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateAgentRequest_InvalidStatus(t *testing.T) {
	req := &dto.CreateAgentRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Test Agent",
		Type:           "support",
		Provider:       "openai",
		APIKey:         "sk-test-key",
		Status:         "invalid_status",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE CHANNEL ROUTING
// ============================================================================

func TestCreateChannelRoutingRequest_Valid(t *testing.T) {
	req := &dto.CreateChannelRoutingRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		AgentID:        "123e4567-e89b-12d3-a456-426614174001",
		Channel:        "whatsapp",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateChannelRoutingRequest_MissingOrg(t *testing.T) {
	req := &dto.CreateChannelRoutingRequest{
		AgentID: "123e4567-e89b-12d3-a456-426614174001",
		Channel: "whatsapp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateChannelRoutingRequest_MissingAgentID(t *testing.T) {
	req := &dto.CreateChannelRoutingRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Channel:        "whatsapp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateChannelRoutingRequest_MissingChannel(t *testing.T) {
	req := &dto.CreateChannelRoutingRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		AgentID:        "123e4567-e89b-12d3-a456-426614174001",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateChannelRoutingRequest_InvalidAgentUUID(t *testing.T) {
	req := &dto.CreateChannelRoutingRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		AgentID:        "not-a-uuid",
		Channel:        "whatsapp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE CONVERSATION FLOW
// ============================================================================

func TestCreateConversationFlowRequest_Valid(t *testing.T) {
	req := &dto.CreateConversationFlowRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Booking Flow",
		TriggerIntent:  "book_appointment",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateConversationFlowRequest_MissingOrg(t *testing.T) {
	req := &dto.CreateConversationFlowRequest{
		Name:          "Booking Flow",
		TriggerIntent: "book_appointment",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateConversationFlowRequest_MissingName(t *testing.T) {
	req := &dto.CreateConversationFlowRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		TriggerIntent:  "book_appointment",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateConversationFlowRequest_MissingTriggerIntent(t *testing.T) {
	req := &dto.CreateConversationFlowRequest{
		OrganizationID: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Booking Flow",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// INTEGRATIONS (stub DTOs)
// ============================================================================

func TestCreateIntegrationRequest_Empty(t *testing.T) {
	req := &dto.CreateIntegrationRequest{}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// RESPONSE JSON SERIALIZATION
// ============================================================================

func TestUpdatePlanResponse_JSON(t *testing.T) {
	resp := &dto.UpdatePlanResponse{
		Code:    200,
		Message: "plan updated successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.UpdatePlanResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}

func TestGetSubscriptionResponse_JSON(t *testing.T) {
	resp := &dto.GetSubscriptionResponse{
		Code:    200,
		Message: "subscription retrieved successfully",
		Subscription: &dto.SubscriptionResponse{
			Id:             "sub_123",
			OrganizationId: "org_456",
			PlanId:         "plan_789",
			Status:         "active",
			BillingCycle:   "monthly",
			Seats:          5,
		},
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.GetSubscriptionResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	require.NotNil(t, decoded.Subscription)
	assert.Equal(t, "active", decoded.Subscription.Status)
}

func TestCreateAgentResponse_JSON(t *testing.T) {
	resp := &dto.CreateAgentResponse{
		Code:    201,
		Message: "agent created successfully",
		AgentID: "agent_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateAgentResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.AgentID, decoded.AgentID)
}

func TestCreateKnowledgeSourceResponse_JSON(t *testing.T) {
	resp := &dto.CreateKnowledgeSourceResponse{
		Code:     201,
		Message:  "knowledge source created successfully",
		SourceID: "ks_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateKnowledgeSourceResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.SourceID, decoded.SourceID)
}

func TestCreateFallbackRuleResponse_JSON(t *testing.T) {
	resp := &dto.CreateFallbackRuleResponse{
		Code:    201,
		Message: "fallback rule created successfully",
		RuleID:  "rule_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateFallbackRuleResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.RuleID, decoded.RuleID)
}

func TestCreateResponseTemplateResponse_JSON(t *testing.T) {
	resp := &dto.CreateResponseTemplateResponse{
		Code:       201,
		Message:    "response template created successfully",
		TemplateID: "tmpl_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateResponseTemplateResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.TemplateID, decoded.TemplateID)
}

func TestCreateChannelRoutingResponse_JSON(t *testing.T) {
	resp := &dto.CreateChannelRoutingResponse{
		Code:      201,
		Message:   "channel routing created successfully",
		RoutingID: "route_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateChannelRoutingResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.RoutingID, decoded.RoutingID)
}

func TestCreateConversationFlowResponse_JSON(t *testing.T) {
	resp := &dto.CreateConversationFlowResponse{
		Code:    201,
		Message: "conversation flow created successfully",
		FlowID:  "flow_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateConversationFlowResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.FlowID, decoded.FlowID)
}

func TestCreateIntegrationResponse_JSON(t *testing.T) {
	resp := &dto.CreateIntegrationResponse{
		Code:    201,
		Message: "integration created successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateIntegrationResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}
