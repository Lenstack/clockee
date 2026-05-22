package integrations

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

func TestGetIntegrations_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetIntegrations(ctx, &dto.GetIntegrationsRequest{
		PageRequest: shared.PageRequest{Limit: 20},
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetIntegration_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := GetIntegration(ctx, "non-existent-id")
	require.Error(t, err)
}

func TestCreateIntegration_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateIntegration(ctx, &dto.CreateIntegrationRequest{
		OrganizationId:  "00000000-0000-0000-0000-000000000001",
		IntegrationType: "calendar",
		ProviderName:    "google",
		ExternalId:      "ext-123",
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
	assert.NotEmpty(t, resp.Integration.Id)
}

func TestCreateIntegration_MissingType(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateIntegration(ctx, &dto.CreateIntegrationRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		ProviderName:   "google",
		ExternalId:     "ext-123",
	})
	require.Error(t, err)
}

func TestCreateIntegration_MissingProvider(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateIntegration(ctx, &dto.CreateIntegrationRequest{
		OrganizationId:  "00000000-0000-0000-0000-000000000001",
		IntegrationType: "calendar",
		ExternalId:      "ext-123",
	})
	require.Error(t, err)
}

func TestUpdateIntegration_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateIntegration(ctx, &dto.CreateIntegrationRequest{
		OrganizationId:  "00000000-0000-0000-0000-000000000001",
		IntegrationType: "calendar",
		ProviderName:    "outlook",
		ExternalId:      "ext-456",
	})
	require.NoError(t, err)

	active := false
	resp, err := UpdateIntegration(ctx, createResp.Integration.Id, &dto.UpdateIntegrationRequest{
		IsActive: &active,
	})
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestDeleteIntegration_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateIntegration(ctx, &dto.CreateIntegrationRequest{
		OrganizationId:  "00000000-0000-0000-0000-000000000001",
		IntegrationType: "calendar",
		ProviderName:    "apple",
		ExternalId:      "ext-789",
	})
	require.NoError(t, err)

	resp, err := DeleteIntegration(ctx, createResp.Integration.Id)
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestSyncIntegration_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateIntegration(ctx, &dto.CreateIntegrationRequest{
		OrganizationId:  "00000000-0000-0000-0000-000000000001",
		IntegrationType: "crm",
		ProviderName:    "salesforce",
		ExternalId:      "ext-101",
	})
	require.NoError(t, err)

	resp, err := SyncIntegration(ctx, createResp.Integration.Id, &dto.SyncIntegrationRequest{})
	require.NoError(t, err)
	assert.Equal(t, 202, resp.Code)
}

func TestGetIntegrationLogs_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateIntegration(ctx, &dto.CreateIntegrationRequest{
		OrganizationId:  "00000000-0000-0000-0000-000000000001",
		IntegrationType: "analytics",
		ProviderName:    "google",
		ExternalId:      "ext-202",
	})
	require.NoError(t, err)

	resp, err := GetIntegrationLogs(ctx, createResp.Integration.Id, &dto.GetIntegrationLogsRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}
