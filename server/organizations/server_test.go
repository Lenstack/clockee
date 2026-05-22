package organizations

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

func TestCreateOrganization_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Test Corp",
		Slug: "test-corp",
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
	assert.NotEmpty(t, resp.ID)
}

func TestCreateOrganization_DuplicateSlug(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Test Corp", Slug: "dup-slug",
	})
	require.NoError(t, err)
	_, err = CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Test Corp 2", Slug: "dup-slug",
	})
	require.Error(t, err)
	assert.Contains(t, err.Error(), "slug already exists")
}

func TestCreateOrganization_MissingName(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{Slug: "no-name"})
	require.Error(t, err)
}

func TestCreateOrganization_MissingSlug(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{Name: "No Slug"})
	require.Error(t, err)
}

func TestGetOrganizations_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetOrganizations(ctx, &dto.GetOrganizationsRequest{
		Page: 1, Limit: 20,
	})
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
	assert.NotNil(t, resp.Organizations)
}

func TestGetOrganization_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Get Test", Slug: "get-test-org",
	})
	require.NoError(t, err)
	resp, err := GetOrganization(ctx, createResp.ID)
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
	assert.Equal(t, "Get Test", resp.Organization.Name)
}

func TestGetOrganization_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := GetOrganization(ctx, "non-existent-id")
	require.Error(t, err)
}

func TestUpdateOrganization_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Update Test", Slug: "update-test-org",
	})
	require.NoError(t, err)
	resp, err := UpdateOrganization(ctx, createResp.ID, &dto.UpdateOrganizationRequest{
		Name: "Updated Corp",
	})
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestDeleteOrganization_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Delete Test", Slug: "delete-test-org",
	})
	require.NoError(t, err)
	resp, err := DeleteOrganization(ctx, createResp.ID)
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestCreateInvitation_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	orgResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Invite Test", Slug: "invite-test-org",
	})
	require.NoError(t, err)
	resp, err := CreateInvitation(ctx, orgResp.ID, &dto.CreateInvitationRequest{
		Email: "invited@example.com", Role: "member",
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
}

func TestCreateInvitation_InvalidEmail(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	orgResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Invite Bad Email", Slug: "invite-bad-email",
	})
	require.NoError(t, err)
	_, err = CreateInvitation(ctx, orgResp.ID, &dto.CreateInvitationRequest{
		Email: "not-an-email", Role: "member",
	})
	require.Error(t, err)
}

func TestGetMembers_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	orgResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Members Test", Slug: "members-test-org",
	})
	require.NoError(t, err)
	resp, err := GetMembers(ctx, orgResp.ID, &dto.GetMembersRequest{
		Page: 1, Limit: 20,
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
	assert.NotEmpty(t, resp.Members)
}

func TestCheckMembership_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	orgResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Check Member", Slug: "check-member-org",
	})
	require.NoError(t, err)
	resp, err := CheckMembership(ctx, orgResp.ID, &dto.CheckMembershipRequest{
		UserId: "test-user-id",
	})
	require.NoError(t, err)
	assert.True(t, resp.IsMember)
}

func TestSwitchOrganization_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	orgResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Switch Test", Slug: "switch-test-org",
	})
	require.NoError(t, err)
	resp, err := SwitchOrganization(ctx, orgResp.ID)
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestCreateOrgAPIKey_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	orgResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "API Key Test", Slug: "apikey-test-org",
	})
	require.NoError(t, err)
	resp, err := CreateAPIKey(ctx, orgResp.ID, &dto.CreateAPIKeyRequest{
		Name: "test-key",
	})
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
	assert.NotEmpty(t, resp.Key)
}

func TestCreateWebhook_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	orgResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Webhook Test", Slug: "webhook-test-org",
	})
	require.NoError(t, err)
	resp, err := CreateWebhook(ctx, orgResp.ID, &dto.CreateWebhookRequest{
		Url:        "https://example.com/webhook",
		EventTypes: []string{"appointment.created", "appointment.cancelled"},
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
}

func TestUpdateOnboarding_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	orgResp, err := CreateOrganization(ctx, &dto.CreateOrganizationRequest{
		Name: "Onboarding Test", Slug: "onboarding-test-org",
	})
	require.NoError(t, err)
	resp, err := UpdateOnboarding(ctx, orgResp.ID, &dto.UpdateOnboardingRequest{
		OnboardingCompleted: true,
		OnboardingStep:      3,
	})
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestCreateOrganization_Validation_Valid(t *testing.T) {
	req := &dto.CreateOrganizationRequest{Name: "Acme Corp", Slug: "acme-corp"}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateOrganization_Validation_MissingName(t *testing.T) {
	req := &dto.CreateOrganizationRequest{Slug: "acme-corp"}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateOrganization_Validation_MissingSlug(t *testing.T) {
	req := &dto.CreateOrganizationRequest{Name: "Acme Corp"}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAPIKey_Validation_Valid(t *testing.T) {
	req := &dto.CreateAPIKeyRequest{Name: "Production Key"}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAPIKey_Validation_MissingName(t *testing.T) {
	req := &dto.CreateAPIKeyRequest{}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestPagination_NormalizeDefaults(t *testing.T) {
	p := shared.PageRequest{}
	p.Normalize()
	assert.Equal(t, 1, p.Page)
	assert.Equal(t, 20, p.Limit)
}

func TestPagination_Offset(t *testing.T) {
	p := shared.PageRequest{Page: 3, Limit: 10}
	p.Normalize()
	assert.Equal(t, 20, p.Offset())
}
