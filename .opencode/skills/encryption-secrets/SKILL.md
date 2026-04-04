---
name: encryption-secrets
description: Encryption and secrets management — JWE tokens, bcrypt passwords, argon2 refresh tokens, Encore secrets, key management.
summary: "shared/jwe.go (310 lines), shared/bcrypt.go, shared/argon.go — JWS-in-JWE tokens (ES256 + ECDH-ES + A256GCM), bcrypt cost 12, argon2id for refresh tokens."
token_hint: full
compatibility: opencode
---

# Encryption & Secrets — Clockee

## Architecture

| Component | File | Algorithm | Purpose |
|-----------|------|-----------|---------|
| **JWE Client** | `shared/jwe.go` (310 lines) | ES256 + ECDH-ES-A256KW + A256GCM | Encrypted JWT tokens |
| **Bcrypt** | `shared/bcrypt.go` | bcrypt DefaultCost (10) | Password hashing |
| **Argon2id** | `shared/argon.go` | argon2id DefaultParams | Refresh token hashing |
| **Encore Secrets** | `encore secret set` | Encrypted at rest | API keys, OAuth secrets |

## JWE Token System

### Token Structure: JWS inside JWE (Sign-then-Encrypt)

```
JWE (encrypted envelope)
  └── JWS (signed payload)
        └── JWT claims (sub, type, jti, exp, etc.)
```

### Algorithms

| Layer | Algorithm | Purpose |
|-------|-----------|---------|
| Signing | ES256 (ECDSA P-256) | Integrity — proves token was issued by us |
| Key Encryption | ECDH-ES-A256KW | Key exchange — only intended recipient can decrypt |
| Content Encryption | A256GCM | Confidentiality — payload is encrypted |

### Client Setup

```go
import "encore.app/server/shared"

client := shared.NewJWEClient(
    shared.JWEWithIssuer("clockee"),
    shared.JWEWithAudience("clockee-app"),
    shared.JWEWithSigningKid("signing-key-1"),
    shared.JWEWithEncryptionKid("encryption-key-1"),
    shared.JWEWithAccessTTL(10 * time.Minute),
    shared.JWEWithRefreshTTL(14 * 24 * time.Hour),
    shared.JWEWithClockSkew(5 * time.Second),
    shared.JWEWithSigningPrivateKeyPEM(signingKeyPEM),
    shared.JWEWithEncryptionPublicKeyPEM(encryptionPubPEM),
    shared.JWEWithDecryptionPrivateKeyPEM(decryptionPrivPEM),
    shared.JWEWithRevocationChecker(revocationStore),
)
```

### Generate Token

```go
token, err := client.GenerateEncryptedJWT(userID, "access", map[string]any{
    "email":  user.Email,
    "role":   user.Role,
    "org_ids": user.OrganizationIDs,
})
```

### Validate Token

```go
parsedToken, err := client.ValidateEncryptedJWT(tokenString, "access")
if err != nil {
    return nil, errs.B().Code(errs.Unauthenticated).Msg("invalid token").Err()
}

sub, _ := parsedToken.Get("sub")        // User ID
email, _ := parsedToken.Get("email")    // Email
role, _ := parsedToken.Get("role")      // Role
jti, _ := parsedToken.Get("jti")        // Token ID (for revocation)
```

### Validation Checks (in order)

1. **JWE format** — must be valid JWE
2. **Algorithm check** — must use ECDH-ES-A256KW + A256GCM
3. **Key ID check** — must match expected encryption kid
4. **Decryption** — must decrypt successfully
5. **JWS format** — inner payload must be valid JWS
6. **Signature check** — must use ES256 with correct signing kid
7. **Claim validation** — issuer, audience, expiry, not-before
8. **Token type check** — must match expected type ("access" or "refresh")
9. **Revocation check** — jti must not be revoked (for refresh tokens)

## Password Hashing (Bcrypt)

```go
import "encore.app/server/shared"

// Hash password
hashed, err := shared.HashPassword(plainPassword)
if err != nil {
    return errs.B().Code(errs.Internal).Msg("failed to hash password").Err()
}

// Verify password
err := shared.ComparePassword(hashedPassword, plainPassword)
if err != nil {
    return errs.B().Code(errs.Unauthenticated).Msg("invalid password").Err()
}
```

### Bcrypt Configuration

- **Cost factor**: `bcrypt.DefaultCost` (10)
- **Clockee recommendation**: Use cost 12 for production (slower but more secure)

## Refresh Token Hashing (Argon2id)

```go
import "encore.app/server/shared"

// Hash refresh token before storing
hash, err := shared.HashRefreshToken(refreshToken)
if err != nil {
    return errs.B().Code(errs.Internal).Msg("failed to hash refresh token").Err()
}

// Verify refresh token
match, err := shared.VerifyRefreshToken(refreshToken, storedHash)
if err != nil || !match {
    return errs.B().Code(errs.Unauthenticated).Msg("invalid refresh token").Err()
}
```

### Why Argon2id for Refresh Tokens?

- Refresh tokens are long-lived (14 days) — need stronger hashing than bcrypt
- Argon2id is memory-hard — resistant to GPU/ASIC attacks
- Used for token reuse detection — hash comparison on every refresh

## Encore Secrets Management

```bash
# Set secrets for each environment
encore secret set --type local StripeSecretKey
encore secret set --type development StripeSecretKey
encore secret set --type staging StripeSecretKey
encore secret set --type production StripeSecretKey
```

```go
// Access secrets in Go
var secrets struct {
    StripeSecretKey     string
    GoogleClientID      string
    GoogleClientSecret  string
    JWTSigningKey       string
    EncryptionKey       string
}

func init() {
    // Secrets are auto-populated by Encore
}
```

## What Gets Encrypted

| Data | Method | Storage |
|------|--------|---------|
| Passwords | bcrypt | `credentials.password_hash` |
| Refresh tokens | argon2id | `refresh_tokens.token_hash` |
| OAuth access tokens | JWE | `oauth_tokens.access_token_encrypted` |
| OAuth refresh tokens | JWE | `oauth_tokens.refresh_token_encrypted` |
| TOTP secrets | JWE | `two_factor.totp_secret_encrypted` |
| API keys | JWE | `api_keys.key_encrypted` |
| JWT access tokens | JWE (sign+encrypt) | Not stored — sent to client |
| JWT refresh tokens | JWE (sign+encrypt) | Hash stored, token sent to client |

## Rules

1. **Never store plaintext passwords** — always bcrypt
2. **Never store plaintext refresh tokens** — always argon2id hash
3. **Never store plaintext OAuth tokens** — always JWE encrypt
4. **Never hardcode secrets** — use Encore secrets
5. **Rotate keys periodically** — update signing/encryption kids
6. **Use revocation checker** — for refresh token invalidation
7. **Clock skew allowance** — 5 seconds for distributed systems
8. **Token type validation** — access tokens can't be used as refresh tokens
