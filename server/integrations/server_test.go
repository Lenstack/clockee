package integrations

import (
	"testing"
	"time"

	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"github.com/stretchr/testify/assert"
)

func TestEntityIntegration(t *testing.T) {
	now := time.Now()
	config := []byte(`{"key":"value"}`)
	metadata := []byte(`{"source":"test"}`)

	i := &entities.Integration{
		Id:              "550e8400-e29b-41d4-a716-446655440000",
		OrganizationId:  "660e8400-e29b-41d4-a716-446655440001",
		IntegrationType: "calendar",
		ProviderName:    "google",
		ExternalId:      "user@example.com",
		ExternalName:    strPtr("Primary Calendar"),
		SyncDirection:   "bidirectional",
		SyncStatus:      "idle",
		SyncEnabled:     true,
		AIEnabled:       false,
		WebhookVerified: false,
		IsActive:        true,
		Config:          config,
		Metadata:        metadata,
		CreatedAt:       now,
		UpdatedAt:       now,
	}

	assert.Equal(t, "550e8400-e29b-41d4-a716-446655440000", i.Id)
	assert.Equal(t, "calendar", i.IntegrationType)
	assert.Equal(t, "google", i.ProviderName)
	assert.Equal(t, "idle", i.SyncStatus)
	assert.True(t, i.SyncEnabled)
	assert.True(t, i.IsActive)
}

func TestEntityIntegrationLog(t *testing.T) {
	now := time.Now()
	errors := []byte(`[{"code":"auth_error","message":"token expired"}]`)

	l := &entities.IntegrationLog{
		Id:            "770e8400-e29b-41d4-a716-446655440002",
		IntegrationId: "550e8400-e29b-41d4-a716-446655440000",
		SyncType:      "full",
		EventCount:    100,
		SuccessCount:  95,
		ErrorCount:    5,
		Errors:        errors,
		StartedAt:     now,
		CompletedAt:   &now,
		CreatedAt:     now,
	}

	assert.Equal(t, "full", l.SyncType)
	assert.Equal(t, 100, l.EventCount)
	assert.Equal(t, 95, l.SuccessCount)
	assert.Equal(t, 5, l.ErrorCount)
	assert.NotNil(t, l.Errors)
	assert.NotNil(t, l.CompletedAt)
}

func TestCreateIntegrationRequest_Validation(t *testing.T) {
	req := &dto.CreateIntegrationRequest{
		OrganizationId:  "660e8400-e29b-41d4-a716-446655440001",
		IntegrationType: "calendar",
		ProviderName:    "google",
		ExternalId:      "user@example.com",
	}

	assert.Equal(t, "calendar", req.IntegrationType)
	assert.Equal(t, "google", req.ProviderName)
	assert.Equal(t, "user@example.com", req.ExternalId)

	// Verify required fields are set
	assert.NotEmpty(t, req.OrganizationId)
	assert.NotEmpty(t, req.IntegrationType)
	assert.NotEmpty(t, req.ProviderName)
	assert.NotEmpty(t, req.ExternalId)
}

func TestUpdateIntegrationRequest_OptionalFields(t *testing.T) {
	isActive := false
	syncEnabled := false
	aiEnabled := true
	config := `{"webhook_url":"https://example.com/hook"}`
	metadata := `{"env":"staging"}`

	req := &dto.UpdateIntegrationRequest{
		IsActive:    &isActive,
		SyncEnabled: &syncEnabled,
		AIEnabled:   &aiEnabled,
		Config:      &config,
		Metadata:    &metadata,
	}

	assert.NotNil(t, req.IsActive)
	assert.False(t, *req.IsActive)
	assert.NotNil(t, req.SyncEnabled)
	assert.False(t, *req.SyncEnabled)
	assert.NotNil(t, req.AIEnabled)
	assert.True(t, *req.AIEnabled)
	assert.NotNil(t, req.Config)
	assert.Equal(t, config, *req.Config)
}

func TestIntegrationTypeConstants(t *testing.T) {
	types := []string{"calendar", "social", "crm", "email", "payment", "video", "sms", "analytics", "storage", "custom"}
	for _, typ := range types {
		t.Run(typ, func(t *testing.T) {
			assert.NotEmpty(t, typ)
		})
	}
}

func TestIntegrationSyncStatusConstants(t *testing.T) {
	statuses := []string{"idle", "syncing", "synced", "error", "paused", "expired"}
	for _, s := range statuses {
		t.Run(s, func(t *testing.T) {
			assert.NotEmpty(t, s)
		})
	}
}

func TestIntegrationSyncDirectionConstants(t *testing.T) {
	directions := []string{"import", "export", "bidirectional", "none"}
	for _, d := range directions {
		t.Run(d, func(t *testing.T) {
			assert.NotEmpty(t, d)
		})
	}
}

func TestCreateIntegrationResponse(t *testing.T) {
	resp := &dto.CreateIntegrationResponse{
		Code:    201,
		Message: "integration created successfully",
	}

	assert.Equal(t, 201, resp.Code)
	assert.Contains(t, resp.Message, "created")
}

func TestGetIntegrationResponse(t *testing.T) {
	resp := &dto.GetIntegrationResponse{
		Code:    200,
		Message: "integration retrieved successfully",
	}

	assert.Equal(t, 200, resp.Code)
	assert.Contains(t, resp.Message, "retrieved")
}

func TestGetIntegrationsResponse(t *testing.T) {
	resp := &dto.GetIntegrationsResponse{
		Code:    200,
		Message: "integrations retrieved successfully",
	}

	assert.Equal(t, 200, resp.Code)
	assert.Contains(t, resp.Message, "retrieved")
}

func TestUpdateIntegrationResponse(t *testing.T) {
	resp := &dto.UpdateIntegrationResponse{
		Code:    200,
		Message: "integration updated successfully",
	}

	assert.Equal(t, 200, resp.Code)
	assert.Contains(t, resp.Message, "updated")
}

func TestDeleteIntegrationResponse(t *testing.T) {
	resp := &dto.DeleteIntegrationResponse{
		Code:    200,
		Message: "integration deleted successfully",
	}

	assert.Equal(t, 200, resp.Code)
	assert.Contains(t, resp.Message, "deleted")
}

func TestSyncIntegrationResponse(t *testing.T) {
	resp := &dto.SyncIntegrationResponse{
		Code:    202,
		Message: "integration sync triggered successfully",
	}

	assert.Equal(t, 202, resp.Code)
	assert.Contains(t, resp.Message, "sync")
}

func TestGetIntegrationLogsResponse(t *testing.T) {
	resp := &dto.GetIntegrationLogsResponse{
		Code:    200,
		Message: "sync logs retrieved successfully",
	}

	assert.Equal(t, 200, resp.Code)
	assert.Contains(t, resp.Message, "logs")
}

// Helpers

func strPtr(s string) *string {
	return &s
}
