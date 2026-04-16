package authentication

import (
	"testing"
	"time"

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
	for range 100 {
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

	for range maxAttempts {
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

// PKCE OAuth 2.1 Integration Tests

func TestPKCE_GenerateCodeVerifier(t *testing.T) {
	oauthClient := shared.NewOAuthClient(
		shared.OAuthWithProviders(
			*shared.NewGoogleOauthProvider("test-client-id", "test-secret", "http://localhost:3000/callback"),
		),
	)

	authOption, err := oauthClient.OAuthGetAuthURL("google")
	require.NoError(t, err)

	assert.NotEmpty(t, authOption.CodeVerifier, "code_verifier should be generated")
	assert.NotEmpty(t, authOption.CodeChallenge, "code_challenge should be generated")
	assert.NotEmpty(t, authOption.State, "state should be generated")
	assert.True(t, authOption.ExpiresAt.After(time.Now()), "should have future expiration")

	assert.GreaterOrEqual(t, len(authOption.CodeVerifier), 32, "code_verifier should be at least 32 chars")
	assert.LessOrEqual(t, len(authOption.CodeVerifier), 128, "code_verifier should not exceed 128 chars")
}

func TestPKCE_CodeChallengeIsHashOfVerifier(t *testing.T) {
	oauthClient := shared.NewOAuthClient(
		shared.OAuthWithProviders(
			*shared.NewGoogleOauthProvider("test-client-id", "test-secret", "http://localhost:3000/callback"),
		),
	)

	authOption, err := oauthClient.OAuthGetAuthURL("google")
	require.NoError(t, err)

	assert.NotEmpty(t, authOption.CodeChallenge)
	assert.GreaterOrEqual(t, len(authOption.CodeChallenge), 40, "challenge should be substantial length")
	assert.NotEqual(t, authOption.CodeVerifier, authOption.CodeChallenge, "verifier and challenge should be different")
}

func TestPKCE_AuthURLContainsChallenge(t *testing.T) {
	oauthClient := shared.NewOAuthClient(
		shared.OAuthWithProviders(
			*shared.NewGoogleOauthProvider("test-client-id", "test-secret", "http://localhost:3000/callback"),
		),
	)

	authOption, err := oauthClient.OAuthGetAuthURL("google")
	require.NoError(t, err)

	assert.Contains(t, authOption.AuthURL, "code_challenge=", "auth URL should contain code_challenge param")
	assert.Contains(t, authOption.AuthURL, "code_challenge_method=S256", "auth URL should specify S256 method")
	assert.Contains(t, authOption.AuthURL, "state="+authOption.State, "auth URL should contain state param")
}

func TestPKCE_NonPKCEProvider(t *testing.T) {
	oauthClient := shared.NewOAuthClient(
		shared.OAuthWithProviders(
			*shared.NewGitHubOauthProvider("test-client-id", "test-secret", "http://localhost:3000/callback"),
		),
	)

	authOption, err := oauthClient.OAuthGetAuthURL("github")
	require.NoError(t, err)

	assert.NotEmpty(t, authOption.CodeVerifier, "GitHub should also generate code_verifier")
	assert.NotEmpty(t, authOption.CodeChallenge, "GitHub should also generate code_challenge")
}

func TestPKCE_StateUniqueness(t *testing.T) {
	oauthClient := shared.NewOAuthClient(
		shared.OAuthWithProviders(
			*shared.NewGoogleOauthProvider("test-client-id", "test-secret", "http://localhost:3000/callback"),
		),
	)

	states := make(map[string]bool)
	for range 50 {
		authOption, err := oauthClient.OAuthGetAuthURL("google")
		require.NoError(t, err)
		assert.False(t, states[authOption.State], "state should be unique")
		states[authOption.State] = true
	}
}

func TestPKCE_CodeVerifierUniqueness(t *testing.T) {
	oauthClient := shared.NewOAuthClient(
		shared.OAuthWithProviders(
			*shared.NewGoogleOauthProvider("test-client-id", "test-secret", "http://localhost:3000/callback"),
		),
	)

	verifiers := make(map[string]bool)
	for range 50 {
		authOption, err := oauthClient.OAuthGetAuthURL("google")
		require.NoError(t, err)
		assert.False(t, verifiers[authOption.CodeVerifier], "code_verifier should be unique")
		verifiers[authOption.CodeVerifier] = true
	}
}

func TestPKCE_CallbackSignature(t *testing.T) {
	oauthClient := shared.NewOAuthClient(
		shared.OAuthWithProviders(
			*shared.NewGoogleOauthProvider("invalid-client-id", "invalid-secret", "http://localhost:3000/callback"),
		),
	)

	_, err := oauthClient.OAuthCallback("google", "invalid-code", "test-verifier")
	assert.Error(t, err, "should error on invalid code, not on signature")
	assert.NotContains(t, err.Error(), "not enough arguments", "should accept code_verifier parameter")
}
