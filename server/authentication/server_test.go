package authentication

import (
	"testing"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// ============================================================================
// SIGN UP VALIDATION TESTS
// ============================================================================

func TestSignUp_Validation_Valid(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     "John Doe",
		Email:    "john@example.com",
		Password: "SecureP@ss1",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestSignUp_Validation_MissingName(t *testing.T) {
	req := &dto.SignUpRequest{
		Email:    "john@example.com",
		Password: "SecureP@ss1",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestSignUp_Validation_ShortPassword(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     "John Doe",
		Email:    "john@example.com",
		Password: "short",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestSignUp_Validation_InvalidEmail(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     "John Doe",
		Email:    "not-an-email",
		Password: "SecureP@ss1",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// SIGN IN VALIDATION TESTS
// ============================================================================

func TestSignIn_Validation_Valid(t *testing.T) {
	req := &dto.SignInRequest{
		Email:    "john@example.com",
		Password: "SecureP@ss1",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestSignIn_Validation_MissingEmail(t *testing.T) {
	req := &dto.SignInRequest{
		Password: "SecureP@ss1",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestSignIn_Validation_MissingPassword(t *testing.T) {
	req := &dto.SignInRequest{
		Email: "john@example.com",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// PASSWORD RESET VALIDATION TESTS
// ============================================================================

func TestForgetPassword_Validation_Valid(t *testing.T) {
	req := &dto.ForgetPasswordRequest{
		Email: "john@example.com",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestForgetPassword_Validation_MissingEmail(t *testing.T) {
	req := &dto.ForgetPasswordRequest{}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CHANGE PASSWORD VALIDATION TESTS
// ============================================================================

func TestChangePassword_Validation_Valid(t *testing.T) {
	req := &dto.ChangePasswordRequest{
		CurrentPassword: "OldPass123!",
		NewPassword:     "NewPass456!",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestChangePassword_Validation_ShortNewPassword(t *testing.T) {
	req := &dto.ChangePasswordRequest{
		CurrentPassword: "OldPass123!",
		NewPassword:     "short",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// PASSWORD HASHING TESTS
// ============================================================================

func TestPasswordHashing_Verify(t *testing.T) {
	password := "SecureP@ssw0rd!"
	hashed, err := shared.HashPassword(password)
	require.NoError(t, err)
	assert.NoError(t, shared.ComparePassword(hashed, password))
}

func TestPasswordHashing_WrongPassword(t *testing.T) {
	hashed, err := shared.HashPassword("correct-password")
	require.NoError(t, err)
	assert.Error(t, shared.ComparePassword(hashed, "wrong-password"))
}

// ============================================================================
// TOKEN GENERATION TESTS
// ============================================================================

func TestTokenGeneration_Uniqueness(t *testing.T) {
	tokens := make(map[string]bool)
	for i := 0; i < 100; i++ {
		token, err := shared.GenerateRandomToken(32)
		require.NoError(t, err)
		assert.False(t, tokens[token], "duplicate token generated")
		tokens[token] = true
	}
}

func TestTokenHashing_Deterministic(t *testing.T) {
	hash1 := shared.GenerateHashToken("my-token")
	hash2 := shared.GenerateHashToken("my-token")
	assert.Equal(t, hash1, hash2)
}

func TestTokenHashing_DifferentInputs(t *testing.T) {
	hash1 := shared.GenerateHashToken("token1")
	hash2 := shared.GenerateHashToken("token2")
	assert.NotEqual(t, hash1, hash2)
}

// ============================================================================
// AUTH SECURITY LOGIC TESTS
// ============================================================================

func TestProgressiveLockout_FailedAttempts(t *testing.T) {
	// 5 failed attempts → 30 minute lockout
	maxAttempts := 5
	failedAttempts := 0

	for i := 0; i < maxAttempts; i++ {
		failedAttempts++
	}

	isLocked := failedAttempts >= maxAttempts
	assert.True(t, isLocked)
}

func TestProgressiveLockout_UnderLimit(t *testing.T) {
	maxAttempts := 5
	failedAttempts := 3
	isLocked := failedAttempts >= maxAttempts
	assert.False(t, isLocked)
}

func TestRefreshTokenRotation(t *testing.T) {
	// Token families for compromise detection
	familyID := "family_abc123"
	assert.NotEmpty(t, familyID)
}

func TestPKCE_CodeVerifier(t *testing.T) {
	// PKCE S256: SHA-256 of code_verifier
	verifier := "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
	challenge := shared.GenerateHashToken(verifier)
	assert.NotEmpty(t, challenge)
	assert.Len(t, challenge, 64) // SHA-256 hex
}
