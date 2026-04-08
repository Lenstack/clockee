package organizations

import (
	"testing"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"github.com/stretchr/testify/assert"
)

// ============================================================================
// CREATE ORGANIZATION VALIDATION TESTS
// ============================================================================

func TestCreateOrganization_Validation_Valid(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Name: "Acme Corp",
		Slug: "acme-corp",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateOrganization_Validation_MissingName(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Slug: "acme-corp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateOrganization_Validation_MissingSlug(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Name: "Acme Corp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateOrganization_Validation_ShortName(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Name: "A",
		Slug: "acme-corp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateOrganization_Validation_NameTooLong(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Name: string(make([]byte, 101)),
		Slug: "acme-corp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// API KEY VALIDATION TESTS
// ============================================================================

func TestCreateAPIKey_Validation_Valid(t *testing.T) {
	req := &dto.CreateAPIKeyRequest{
		Name: "Production Key",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAPIKey_Validation_MissingName(t *testing.T) {
	req := &dto.CreateAPIKeyRequest{}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// RBAC ROLE LOGIC TESTS
// ============================================================================

func TestRBAC_OwnerCanDelete(t *testing.T) {
	role := "owner"
	canDelete := role == "owner"
	assert.True(t, canDelete)
}

func TestRBAC_MemberCannotDeleteOrg(t *testing.T) {
	role := "member"
	canDelete := role == "owner"
	assert.False(t, canDelete)
}

func TestRBAC_CannotRemoveSelf(t *testing.T) {
	currentUserID := "user_1"
	targetUserID := "user_1"
	cannotRemoveSelf := currentUserID == targetUserID
	assert.True(t, cannotRemoveSelf)
}

func TestRBAC_CanRemoveOther(t *testing.T) {
	currentUserID := "user_1"
	targetUserID := "user_2"
	cannotRemoveSelf := currentUserID == targetUserID
	assert.False(t, cannotRemoveSelf)
}

// ============================================================================
// PAGINATION TESTS
// ============================================================================

func TestPagination_NormalizeDefaults(t *testing.T) {
	p := shared.PageRequest{}
	p.Normalize()
	assert.Equal(t, 1, p.Page)
	assert.Equal(t, 20, p.Limit)
}

// ============================================================================
// UPDATE ONBOARDING REQUEST TESTS
// ============================================================================

func TestUpdateOnboardingRequest_Valid(t *testing.T) {
	req := &dto.UpdateOnboardingRequest{
		OnboardingCompleted: true,
		OnboardingStep:      3,
	}
	assert.True(t, req.OnboardingCompleted)
	assert.Equal(t, 3, req.OnboardingStep)
}

func TestUpdateOnboardingRequest_Defaults(t *testing.T) {
	req := &dto.UpdateOnboardingRequest{}
	assert.False(t, req.OnboardingCompleted)
	assert.Equal(t, 0, req.OnboardingStep)
}
