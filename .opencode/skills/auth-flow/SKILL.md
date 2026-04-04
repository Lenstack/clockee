---
name: auth-flow
summary: "OAuth 2.1 auth — sign-up, sign-in, JWT, refresh token rotation, 2FA, lockout, social auth, magic links."
token_hint: full
compatibility: opencode
---

# Authentication Flow — Clockee OAuth 2.1

## Architecture

- **Service**: `authentication/` — fully implemented
- **Shared**: `shared/jwt.go`, `shared/argon.go`, `shared/bcrypt.go`, `shared/oauth.go`, `shared/cookie.go`
- **Database**: 15 tables in `authentication` database
- **DB functions**: `auth_record_failed_login()`, `auth_detect_token_reuse()`, `auth_check_rate_limit()`

## Sign-Up Flow

```
POST /auth/sign_up
1. Validate input (email, password min 8, name min 2)
2. Check email uniqueness
3. Hash password with bcrypt (cost 12)
4. Create user + credentials account
5. Generate email verification token
6. Publish UserCreated event
7. Publish email verification notification
8. Return 200 → redirect to /email-verification
```

## Sign-In Flow (Credentials)

```
POST /auth/sign_in
1. Record login attempt (progressive lockout tracking)
2. Look up user by email
3. Verify bcrypt password
4. Check banned status
5. Check email verification status
6. If 2FA enabled → validate TOTP code (with backup codes fallback)
7. Generate JWT access token (10 min, ES256)
8. Generate refresh token (14 days)
9. Create token family + SHA-256 hash
10. Create session in DB + cache
11. Publish UserLoggedIn event
12. Return { accessToken, refreshToken, expiresAt }
```

## Refresh Token Flow (OAuth 2.1 Rotation)

```
POST /auth/refresh_token
1. Validate refresh JWT (signature, expiry)
2. Check revocation status (cache + DB)
3. Detect token reuse via auth_detect_token_reuse() DB function
   - If reuse detected → poison entire token family → force re-auth
4. Issue new access + refresh tokens
5. Update token family rotation count
6. Return new token pair
```

## JWT Token Structure

```go
// Access token claims
type AccessClaims struct {
    UserID    string   `json:"sub"`
    Email     string   `json:"email"`
    Role      string   `json:"role"`
    OrgIDs    []string `json:"org_ids"`
    TokenType string   `json:"token_type"` // "access"
    jwt.RegisteredClaims
}

// Refresh token claims
type RefreshClaims struct {
    UserID    string `json:"sub"`
    FamilyID  string `json:"family_id"`
    TokenType string `json:"token_type"` // "refresh"
    jwt.RegisteredClaims
}
```

## Two-Factor Authentication

```go
// Enable 2FA
func (s *Server) EnableTwoFactor(ctx context.Context, req *dto.EnableTwoFactorRequest) (*dto.TwoFactorResponse, error) {
    // 1. Generate TOTP secret
    secret := otp.GenerateTOTP()

    // 2. Encrypt secret with JWE
    encrypted := shared.JWEEncrypt(secret)

    // 3. Generate 10 backup codes
    codes := generateBackupCodes(10)

    // 4. Hash backup codes with bcrypt
    hashedCodes := hashBackupCodes(codes)

    // 5. Store in two_factor table
    sqldb.Exec(ctx, `INSERT INTO two_factor ...`, userID, encrypted, hashedCodes)

    // 6. Return secret (for QR code) + backup codes (one-time display)
    return &dto.TwoFactorResponse{Secret: secret, BackupCodes: codes}, nil
}

// Verify 2FA during sign-in
func (s *Server) verifyTwoFactor(ctx context.Context, userID, code string) error {
    // 1. Get encrypted TOTP secret
    // 2. Decrypt with JWE
    // 3. Verify TOTP code (with 30s window tolerance)
    // 4. If code doesn't match, check backup codes
    // 5. If backup code matches, mark as used
}
```

## Social Auth (OAuth 2.0)

```go
// Supported providers: Google, Discord (infrastructure for 8)
POST /auth/sign_in/social
1. Generate PKCE code verifier + challenge (S256)
2. Build OAuth authorize URL with state + PKCE
3. Return redirect_url to frontend
4. Frontend redirects user to provider
5. Provider redirects back to /auth/sign_in/callback/:provider
6. Exchange code for tokens (with PKCE verifier)
7. Create/find user account
8. Generate JWT tokens
9. Redirect to frontend with tokens
```

## Account Lockout

```sql
-- Progressive lockout via DB function
CREATE OR REPLACE FUNCTION auth_record_failed_login(user_id UUID)
RETURNS VOID AS $$
DECLARE
    fail_count INT;
BEGIN
    INSERT INTO login_attempts (user_id, attempted_at) VALUES (user_id, NOW());

    SELECT COUNT(*) INTO fail_count
    FROM login_attempts
    WHERE user_id = $1 AND attempted_at > NOW() - INTERVAL '30 minutes';

    IF fail_count >= 5 THEN
        UPDATE users SET locked_until = NOW() + INTERVAL '30 minutes' WHERE id = user_id;
    END IF;
END;
$$ LANGUAGE plpgsql;
```

## Frontend Auth Pattern

```typescript
// Sign-in
const api = await createServerApi("public");
const result = await api.authentication.SignIn({ email, password });
setAuth({
  accessToken: result.access_token,
  refreshToken: result.refresh_token,
  expiresAt: result.expires_at,
});
navigate("/orgs");

// Social sign-in
const result = await api.authentication.SignInSocial({ provider: "google" });
window.location.href = result.redirect_url;

// Sign-out
const api = await createServerApi("private");
await api.authentication.SignOut();
clearAuth();
navigate("/sign-in");
```

## Rules

1. **PKCE S256 only** — no implicit flow, no authorization code without PKCE
2. **Refresh token rotation** — each refresh invalidates the previous token
3. **Token family poisoning** — reuse detection invalidates entire family
4. **Password hashing** — bcrypt cost 12, never store plaintext
5. **TOTP secrets encrypted** — JWE encryption before storage
6. **Rate limiting** — 60 req/min per user, progressive lockout on failed logins
7. **Session JTIs only** — sessions store token identifiers, not full tokens
