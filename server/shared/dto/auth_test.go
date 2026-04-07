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
// SIGN UP
// ============================================================================

func TestSignUpRequest_Valid(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     "John Doe",
		Email:    "john@example.com",
		Password: "SecureP@ss1",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestSignUpRequest_MissingName(t *testing.T) {
	req := &dto.SignUpRequest{
		Email:    "john@example.com",
		Password: "SecureP@ss1",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestSignUpRequest_ShortName(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     "J",
		Email:    "john@example.com",
		Password: "SecureP@ss1",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestSignUpRequest_InvalidEmail(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     "John Doe",
		Email:    "not-an-email",
		Password: "SecureP@ss1",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestSignUpRequest_ShortPassword(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     "John Doe",
		Email:    "john@example.com",
		Password: "short",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestSignUpRequest_LongName(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     string(make([]byte, 101)),
		Email:    "john@example.com",
		Password: "SecureP@ss1",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// SIGN IN
// ============================================================================

func TestSignInRequest_Valid(t *testing.T) {
	req := &dto.SignInRequest{
		Email:    "john@example.com",
		Password: "SecureP@ss1",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestSignInRequest_WithTwoFactor(t *testing.T) {
	req := &dto.SignInRequest{
		Email:         "john@example.com",
		Password:      "SecureP@ss1",
		TwoFactorCode: "123456",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestSignInRequest_MissingEmail(t *testing.T) {
	req := &dto.SignInRequest{
		Password: "SecureP@ss1",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestSignInRequest_MissingPassword(t *testing.T) {
	req := &dto.SignInRequest{
		Email: "john@example.com",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestSignInRequest_ShortPassword(t *testing.T) {
	req := &dto.SignInRequest{
		Email:    "john@example.com",
		Password: "short",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestSignInRequest_InvalidEmail(t *testing.T) {
	req := &dto.SignInRequest{
		Email:    "not-an-email",
		Password: "SecureP@ss1",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// FORGET PASSWORD
// ============================================================================

func TestForgetPasswordRequest_Valid(t *testing.T) {
	req := &dto.ForgetPasswordRequest{
		Email: "john@example.com",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestForgetPasswordRequest_MissingEmail(t *testing.T) {
	req := &dto.ForgetPasswordRequest{}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestForgetPasswordRequest_InvalidEmail(t *testing.T) {
	req := &dto.ForgetPasswordRequest{
		Email: "not-an-email",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CHANGE PASSWORD
// ============================================================================

func TestChangePasswordRequest_Valid(t *testing.T) {
	req := &dto.ChangePasswordRequest{
		CurrentPassword: "OldPass123!",
		NewPassword:     "NewPass456!",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestChangePasswordRequest_MissingCurrent(t *testing.T) {
	req := &dto.ChangePasswordRequest{
		NewPassword: "NewPass456!",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestChangePasswordRequest_MissingNew(t *testing.T) {
	req := &dto.ChangePasswordRequest{
		CurrentPassword: "OldPass123!",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestChangePasswordRequest_ShortNewPassword(t *testing.T) {
	req := &dto.ChangePasswordRequest{
		CurrentPassword: "OldPass123!",
		NewPassword:     "short",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestChangePasswordRequest_ShortCurrentPassword(t *testing.T) {
	req := &dto.ChangePasswordRequest{
		CurrentPassword: "short",
		NewPassword:     "NewPass456!",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// SIGN OUT
// ============================================================================

func TestSignOutRequest_Valid(t *testing.T) {
	req := &dto.SignOutRequest{
		AccessToken:  "some-access-token",
		RefreshToken: "some-refresh-token",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestSignOutRequest_EmptyFields(t *testing.T) {
	// SignOutRequest has no required validation tags, so empty is valid
	req := &dto.SignOutRequest{}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE ORGANIZATION
// ============================================================================

func TestCreateOrganizationRequest_Valid(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Name: "Acme Corp",
		Slug: "acme-corp",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateOrganizationRequest_MissingName(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Slug: "acme-corp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateOrganizationRequest_MissingSlug(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Name: "Acme Corp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateOrganizationRequest_ShortName(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Name: "A",
		Slug: "acme-corp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateOrganizationRequest_ShortSlug(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Name: "Acme Corp",
		Slug: "ab",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateOrganizationRequest_LongName(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Name: string(make([]byte, 101)),
		Slug: "acme-corp",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateOrganizationRequest_LongSlug(t *testing.T) {
	req := &dto.CreateOrganizationRequest{
		Name: "Acme Corp",
		Slug: string(make([]byte, 51)),
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// RESPONSE JSON SERIALIZATION
// ============================================================================

func TestSignUpResponse_JSON(t *testing.T) {
	resp := &dto.SignUpResponse{
		Code:    201,
		Message: "user registered successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.SignUpResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.Message, decoded.Message)
}

func TestSignInResponse_JSON(t *testing.T) {
	resp := &dto.SignInResponse{
		Code:         200,
		Message:      "login successful",
		AccessToken:  "eyJhbGciOiJFUzI1NiIs...",
		RefreshToken: "dGhpcyBpcyBhIHJlZnJlc2g...",
		ExpiresAt:    1705312800,
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.SignInResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.AccessToken, decoded.AccessToken)
	assert.Equal(t, resp.RefreshToken, decoded.RefreshToken)
	assert.Equal(t, resp.ExpiresAt, decoded.ExpiresAt)
}

func TestCreateOrganizationResponse_JSON(t *testing.T) {
	resp := &dto.CreateOrganizationResponse{
		Code:    201,
		Message: "organization created successfully",
		ID:      "org_123e4567-e89b-12d3-a456-426614174000",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateOrganizationResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.ID, decoded.ID)
	assert.Equal(t, resp.Message, decoded.Message)
}
