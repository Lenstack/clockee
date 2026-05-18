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
// CREATE PREFERENCE (NOTIFICATIONS)
// ============================================================================

func TestCreatePreferenceRequest_Valid(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "organization",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      "appointment_booked",
		Channel:        "email",
		TimingType:     "on_event",
		TimingMinutes:  0,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreatePreferenceRequest_MissingOrg(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		EntityType: "organization",
		EntityId:   "123e4567-e89b-12d3-a456-426614174001",
		EventType:  "appointment_booked",
		Channel:    "email",
		TimingType: "on_event",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreferenceRequest_MissingEntityType(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      "appointment_booked",
		Channel:        "email",
		TimingType:     "on_event",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreferenceRequest_InvalidEntityType(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "invalid_type",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      "appointment_booked",
		Channel:        "email",
		TimingType:     "on_event",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreferenceRequest_ValidEntityTypes(t *testing.T) {
	types := []string{"organization", "service", "staff", "customer"}
	for _, et := range types {
		t.Run(et, func(t *testing.T) {
			req := &dto.CreatePreferenceRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				EntityType:     et,
				EntityId:       "123e4567-e89b-12d3-a456-426614174001",
				EventType:      "appointment_booked",
				Channel:        "email",
				TimingType:     "on_event",
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreatePreferenceRequest_ValidChannels(t *testing.T) {
	channels := []string{"email", "sms", "whatsapp", "push", "in_app", "webhook"}
	for _, ch := range channels {
		t.Run(ch, func(t *testing.T) {
			req := &dto.CreatePreferenceRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				EntityType:     "organization",
				EntityId:       "123e4567-e89b-12d3-a456-426614174001",
				EventType:      "appointment_booked",
				Channel:        ch,
				TimingType:     "on_event",
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreatePreferenceRequest_InvalidChannel(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "organization",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      "appointment_booked",
		Channel:        "telegram",
		TimingType:     "on_event",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreferenceRequest_ValidTimingTypes(t *testing.T) {
	timings := []string{"before", "after", "on_event", "recurring"}
	for _, tt := range timings {
		t.Run(tt, func(t *testing.T) {
			req := &dto.CreatePreferenceRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				EntityType:     "organization",
				EntityId:       "123e4567-e89b-12d3-a456-426614174001",
				EventType:      "appointment_booked",
				Channel:        "email",
				TimingType:     tt,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreatePreferenceRequest_InvalidTimingType(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "organization",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      "appointment_booked",
		Channel:        "email",
		TimingType:     "invalid",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreferenceRequest_MissingEntityId(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "organization",
		EventType:      "appointment_booked",
		Channel:        "email",
		TimingType:     "on_event",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreferenceRequest_MissingEventType(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "organization",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		Channel:        "email",
		TimingType:     "on_event",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreferenceRequest_EventTypeTooLong(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "organization",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      string(make([]byte, 101)),
		Channel:        "email",
		TimingType:     "on_event",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreferenceRequest_NegativeTimingMinutes(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "organization",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      "appointment_booked",
		Channel:        "email",
		TimingType:     "before",
		TimingMinutes:  -5,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE API KEY (ORGANIZATIONS)
// ============================================================================

func TestCreateAPIKeyRequest_Valid(t *testing.T) {
	req := &dto.CreateAPIKeyRequest{
		Name: "Production API Key",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAPIKeyRequest_MissingName(t *testing.T) {
	req := &dto.CreateAPIKeyRequest{}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAPIKeyRequest_WithPermissions(t *testing.T) {
	req := &dto.CreateAPIKeyRequest{
		Name:        "Production API Key",
		Permissions: []string{"read", "write"},
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAPIKeyRequest_WithExpiry(t *testing.T) {
	expiresAt := "2025-12-31T23:59:59Z"
	req := &dto.CreateAPIKeyRequest{
		Name:      "Temporary Key",
		ExpiresAt: &expiresAt,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE WEBHOOK (ORGANIZATIONS)
// ============================================================================

func TestCreateWebhookRequest_Valid(t *testing.T) {
	req := &dto.CreateWebhookRequest{
		Url:        "https://example.com/webhook",
		EventTypes: []string{"appointment.booked", "payment.succeeded"},
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateWebhookRequest_Minimal(t *testing.T) {
	req := &dto.CreateWebhookRequest{}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateWebhookRequest_WithAllFields(t *testing.T) {
	desc := "Production webhook"
	secret := "whsec_abc123"
	isActive := true
	req := &dto.CreateWebhookRequest{
		Url:         "https://example.com/webhook",
		EventTypes:  []string{"appointment.booked"},
		Description: &desc,
		Secret:      &secret,
		IsActive:    isActive,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE CONVERSATION (MESSAGING - stub)
// ============================================================================

func TestCreateConversationRequest_Valid(t *testing.T) {
	req := &dto.CreateConversationRequest{
		OrganizationID: "550e8400-e29b-41d4-a716-446655440000",
		Channel:        "whatsapp",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// RESPONSE JSON SERIALIZATION
// ============================================================================

func TestCreatePreferenceResponse_JSON(t *testing.T) {
	resp := &dto.CreatePreferenceResponse{
		Code:    201,
		Message: "preference created successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreatePreferenceResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}

func TestCreateAPIKeyResponse_JSON(t *testing.T) {
	resp := &dto.CreateAPIKeyResponse{
		Code:    201,
		Message: "API key created successfully",
		Key:     "ck_live_abc123xyz",
		Name:    "Production Key",
		Prefix:  "ck_l",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateAPIKeyResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Key, decoded.Key)
	assert.Equal(t, resp.Prefix, decoded.Prefix)
}

func TestCreateWebhookResponse_JSON(t *testing.T) {
	resp := &dto.CreateWebhookResponse{
		Code:    201,
		Message: "webhook created successfully",
		Secret:  "whsec_abc123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateWebhookResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.Secret, decoded.Secret)
}

func TestCreateConversationResponse_JSON(t *testing.T) {
	resp := &dto.CreateConversationResponse{
		Code:    201,
		Message: "conversation created successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateConversationResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}
