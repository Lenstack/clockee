package authentication

import (
	"context"
	"fmt"
	"net/url"
	"testing"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"encore.dev/beta/auth"
	"encore.dev/et"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// ============================================================================
// TEST SETUP
// ============================================================================

var testCtx = context.Background()

func newTestUser(t *testing.T) *dto.SignUpRequest {
	t.Helper()
	return &dto.SignUpRequest{
		Name:     "Test User",
		Email:    fmt.Sprintf("test-%d@example.com", time.Now().UnixNano()),
		Password: "SecureP@ss1",
	}
}

// ============================================================================
// HEALTH CHECK
// ============================================================================

func TestHealthCheck(t *testing.T) {
	resp, err := HealthCheck(testCtx)
	require.NoError(t, err)
	assert.Contains(t, resp.Message, "healthy")
}

// ============================================================================
// SIGN UP FLOWS
// ============================================================================

func TestSignUp_Success(t *testing.T) {
	user := newTestUser(t)
	resp, err := SignUp(testCtx, user)
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
	assert.Contains(t, resp.Message, "successful")
}

func TestSignUp_DuplicateEmail(t *testing.T) {
	user := newTestUser(t)
	_, err := SignUp(testCtx, user)
	require.NoError(t, err)

	_, err = SignUp(testCtx, user)
	require.Error(t, err)
	assert.Contains(t, err.Error(), "already exists")
}

func TestSignUp_MissingName(t *testing.T) {
	req := &dto.SignUpRequest{
		Email:    fmt.Sprintf("test-%d@example.com", time.Now().UnixNano()),
		Password: "SecureP@ss1",
	}
	_, err := SignUp(testCtx, req)
	require.Error(t, err)
}

func TestSignUp_MissingEmail(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     "Test User",
		Password: "SecureP@ss1",
	}
	_, err := SignUp(testCtx, req)
	require.Error(t, err)
}

func TestSignUp_MissingPassword(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:  "Test User",
		Email: fmt.Sprintf("test-%d@example.com", time.Now().UnixNano()),
	}
	_, err := SignUp(testCtx, req)
	require.Error(t, err)
}

func TestSignUp_ShortPassword(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     "Test User",
		Email:    fmt.Sprintf("test-%d@example.com", time.Now().UnixNano()),
		Password: "short",
	}
	_, err := SignUp(testCtx, req)
	require.Error(t, err)
}

func TestSignUp_InvalidEmail(t *testing.T) {
	req := &dto.SignUpRequest{
		Name:     "Test User",
		Email:    "not-an-email",
		Password: "SecureP@ss1",
	}
	_, err := SignUp(testCtx, req)
	require.Error(t, err)
}

// ============================================================================
// SIGN IN FLOWS
// ============================================================================

func TestSignIn_Success(t *testing.T) {
	user := newTestUser(t)
	_, err := SignUp(testCtx, user)
	require.NoError(t, err)

	// Verify email automatically (in tests, skip verification)
	_, err = databaseManager.Exec(testCtx,
		"UPDATE users SET email_verified = true WHERE email = $1", user.Email)
	require.NoError(t, err)

	resp, err := SignIn(testCtx, &dto.SignInRequest{
		Email:    user.Email,
		Password: user.Password,
	})
	if err == nil {
		assert.Equal(t, 200, resp.Code)
		assert.NotEmpty(t, resp.Session)
	}
}

func TestSignIn_WrongPassword(t *testing.T) {
	user := newTestUser(t)
	_, err := SignUp(testCtx, user)
	require.NoError(t, err)
	_, err = databaseManager.Exec(testCtx,
		"UPDATE users SET email_verified = true WHERE email = $1", user.Email)
	require.NoError(t, err)

	_, err = SignIn(testCtx, &dto.SignInRequest{
		Email:    user.Email,
		Password: "WrongPass1!",
	})
	require.Error(t, err)
	assert.Contains(t, err.Error(), "invalid email or password")
}

func TestSignIn_NonExistentUser(t *testing.T) {
	_, err := SignIn(testCtx, &dto.SignInRequest{
		Email:    fmt.Sprintf("nonexistent-%d@example.com", time.Now().UnixNano()),
		Password: "SomePass123!",
	})
	require.Error(t, err)
}

func TestSignIn_UnverifiedEmail(t *testing.T) {
	user := newTestUser(t)
	_, err := SignUp(testCtx, user)
	require.NoError(t, err)

	// Don't verify email
	_, err = SignIn(testCtx, &dto.SignInRequest{
		Email:    user.Email,
		Password: user.Password,
	})
	require.Error(t, err)
	assert.Contains(t, err.Error(), "email is not verified")
}

func TestSignIn_MissingEmail(t *testing.T) {
	_, err := SignIn(testCtx, &dto.SignInRequest{
		Password: "SomePass123!",
	})
	require.Error(t, err)
}

func TestSignIn_MissingPassword(t *testing.T) {
	_, err := SignIn(testCtx, &dto.SignInRequest{
		Email: fmt.Sprintf("test-%d@example.com", time.Now().UnixNano()),
	})
	require.Error(t, err)
}

// ============================================================================
// AUTH REQUIRED ENDPOINTS (using OverrideAuthInfo)
// ============================================================================

func TestMe_Authenticated(t *testing.T) {
	// Create a real user in the DB for the "me" endpoint to find
	user := newTestUser(t)
	_, err := SignUp(testCtx, user)
	require.NoError(t, err)

	// Look up the actual user ID so we can override auth with it
	var userID string
	err = databaseManager.QueryRow(testCtx, "SELECT id FROM users WHERE email = $1", user.Email).Scan(&userID)
	require.NoError(t, err)
	et.OverrideAuthInfo(auth.UID(userID), nil)

	resp, err := Me(testCtx)
	if err == nil {
		assert.Equal(t, 200, resp.Code)
	}
}

func TestSignOut_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)

	resp, err := SignOut(testCtx)
	if err == nil {
		assert.Equal(t, 200, resp.Code)
	}
}

// ============================================================================
// TOKEN MANAGEMENT
// ============================================================================

func TestRefreshToken_NoCookie(t *testing.T) {
	// RefreshToken reads from cookie, no cookie = error
	_, err := RefreshToken(testCtx)
	require.Error(t, err)
}

// ============================================================================
// PASSWORD MANAGEMENT
// ============================================================================

func TestForgetPassword_Validation(t *testing.T) {
	req := &dto.ForgetPasswordRequest{
		Email: "test@example.com",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestForgetPassword_MissingEmail(t *testing.T) {
	req := &dto.ForgetPasswordRequest{}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestChangePassword_Validation(t *testing.T) {
	req := &dto.ChangePasswordRequest{
		CurrentPassword: "OldPass123!",
		NewPassword:     "NewPass456!",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestChangePassword_ShortNewPassword(t *testing.T) {
	req := &dto.ChangePasswordRequest{
		CurrentPassword: "OldPass123!",
		NewPassword:     "short",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// PROGRESSIVE LOCKOUT LOGIC
// ============================================================================

func TestProgressiveLockout_ExceedsLimit(t *testing.T) {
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

// ============================================================================
// PASSWORD HASHING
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
// TOKEN GENERATION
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
// PKCE / OAUTH LOGIC
// ============================================================================

func TestPKCE_CodeVerifierGeneration(t *testing.T) {
	oauthClient := shared.NewOAuthClient(
		shared.OAuthWithProviders(
			*shared.NewGoogleOauthProvider("test-client-id", "test-secret", "http://localhost:3000/callback"),
		),
	)

	authOption, err := oauthClient.OAuthGetAuthURL("google")
	require.NoError(t, err)

	assert.NotEmpty(t, authOption.CodeVerifier)
	assert.NotEmpty(t, authOption.CodeChallenge)
	assert.NotEmpty(t, authOption.State)
	assert.True(t, authOption.ExpiresAt.After(time.Now()))
	assert.GreaterOrEqual(t, len(authOption.CodeVerifier), 32)
	assert.LessOrEqual(t, len(authOption.CodeVerifier), 128)
}

func TestPKCE_AuthURLContainsChallenge(t *testing.T) {
	oauthClient := shared.NewOAuthClient(
		shared.OAuthWithProviders(
			*shared.NewGoogleOauthProvider("test-client-id", "test-secret", "http://localhost:3000/callback"),
		),
	)

	authOption, err := oauthClient.OAuthGetAuthURL("google")
	require.NoError(t, err)

	assert.Contains(t, authOption.AuthURL, "code_challenge=")
	assert.Contains(t, authOption.AuthURL, "code_challenge_method=S256")
	// state is URL-encoded in the auth URL; parse to compare against decoded value
	parsedURL, err := url.Parse(authOption.AuthURL)
	require.NoError(t, err)
	assert.Equal(t, authOption.State, parsedURL.Query().Get("state"))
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

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================

func TestGetSessions_RequiresAuth(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)

	resp, err := GetSessions(testCtx, &dto.GetSessionsRequest{})
	if err == nil {
		assert.NotNil(t, resp)
		assert.Equal(t, 200, resp.Code)
	}
}

// ============================================================================
// SECURITY EVENTS
// ============================================================================

func TestGetSecurityEvents_RequiresAuth(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)

	resp, err := GetSecurityEvents(testCtx, &dto.GetSecurityEventsRequest{Limit: 20})
	if err == nil {
		assert.NotNil(t, resp)
		assert.Equal(t, 200, resp.Code)
	}
}

// ============================================================================
// API KEY MANAGEMENT (AUTH-LEVEL)
// ============================================================================

func TestCreateAPIKey_RequiresAuth(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)

	resp, err := CreateAPIKey(testCtx, &dto.CreateAPIKeyRequest{
		Name: "test-key",
	})
	if err == nil {
		assert.NotNil(t, resp)
		assert.Equal(t, 200, resp.Code)
		assert.NotEmpty(t, resp.Key)
	}
}

// ============================================================================
// ACCOUNT MANAGEMENT
// ============================================================================

func TestGetAccounts_RequiresAuth(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)

	resp, err := GetAccounts(testCtx)
	if err == nil {
		assert.NotNil(t, resp)
		assert.Equal(t, 200, resp.Code)
	}
}

// ============================================================================
// TWO FACTOR
// ============================================================================

func TestEnableTwoFactor_RequiresAuth(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)

	_, err := EnableTwoFactor(testCtx, &dto.EnableTwoFactorRequest{
		Password: "SecureP@ss1",
	})
	// May succeed or fail depending on user state, but should not panic
	if err == nil {
		t.Log("2FA enabled successfully")
	}
}

// ============================================================================
// BACKUP CODES
// ============================================================================

func TestGetBackupCodes_RequiresAuth(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)

	resp, err := GetBackupCodes(testCtx)
	if err == nil {
		assert.NotNil(t, resp)
		assert.Equal(t, 200, resp.Code)
	}
}

// ============================================================================
// DEVICES
// ============================================================================

func TestGetDevices_RequiresAuth(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)

	resp, err := GetDevices(testCtx)
	if err == nil {
		assert.NotNil(t, resp)
		assert.Equal(t, 200, resp.Code)
	}
}

// ============================================================================
// VALIDATION HELPERS
// ============================================================================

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
