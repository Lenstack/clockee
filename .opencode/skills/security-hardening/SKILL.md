---
name: security-hardening
summary: "OWASP checklist, IDOR prevention, SQL injection, auth middleware, secrets audit for Encore Go + React."
token_hint: full
compatibility: opencode
---

# Security Hardening — Clockee

## Authentication Security

### JWT Token Handling
- Access tokens: 10-minute expiry, ES256 signed
- Refresh tokens: 14-day expiry, stored as SHA-256 hashes in DB
- Token families with rotation — detect reuse to identify compromise
- Revocation cache + DB for immediate invalidation

### Password Security
- bcrypt hashing (cost factor 12) via `shared.BcryptHash()`
- Progressive account lockout: 5 failed attempts → 30-minute lockout
- Password reset tokens: hashed before storage, single-use, 1-hour expiry

### 2FA
- TOTP with encrypted secret storage (JWE)
- 10 backup codes, hashed before storage
- Backup codes are single-use

## IDOR Prevention

**CRITICAL**: Every endpoint MUST verify organization ownership:

```go
// WRONG — trusts client-supplied org ID
func (s *Server) GetService(ctx context.Context, req *dto.GetServiceRequest) (*dto.ServiceResponse, error) {
    svc, err := sqldb.QueryRow(ctx, `SELECT * FROM services WHERE id = $1`, req.ID).Scan(...)
}

// CORRECT — validates org ownership from JWT
func (s *Server) GetService(ctx context.Context, req *dto.GetServiceRequest) (*dto.ServiceResponse, error) {
    userID := auth.UserID(ctx) // from JWT
    // Verify user belongs to the organization
    orgID, err := s.getOrgForUser(ctx, userID, req.OrganizationID)
    if err != nil {
        return nil, errs.B().Code(errs.PermissionDenied).Msg("access denied").Err()
    }
    svc, err := sqldb.QueryRow(ctx, `SELECT * FROM services WHERE id = $1 AND organization_id = $2`, req.ID, orgID).Scan(...)
}
```

## SQL Injection Prevention

- **Always use parameterized queries** — `sqldb.Query(ctx, `SELECT * FROM t WHERE id = $1`, id)`
- **Never concatenate user input into SQL strings**
- **Use `pgx` parameterized queries** — Encore's `sqldb` wraps pgx safely

## Secrets Management

```bash
# Set secrets via Encore CLI — NEVER in code
encore secret set --type production StripeSecretKey
encore secret set --type development StripeSecretKey
encore secret set --type local StripeSecretKey
```

```go
// Access secrets in Go
import "encore.dev/config"

var stripeKey = config.Secret("StripeSecretKey")
```

**FORBIDDEN patterns:**
- `os.Getenv("API_KEY")` — use Encore secrets
- Hardcoded strings: `apiKey := "sk_live_..."` — NEVER
- Secrets in environment files committed to git

## Input Validation

```go
// Validate ALL input with go-playground/validator
type CreateRequest struct {
    Email string `json:"email" validate:"required,email"`
    Name  string `json:"name" validate:"required,min=2,max=100"`
    Role  string `json:"role" validate:"required,oneof=admin member viewer"`
}

func (s *Server) Create(ctx context.Context, req *CreateRequest) (*Response, error) {
    if err := shared.Validate(req); err != nil {
        return nil, errs.B().Code(errs.InvalidArgument).Err()
    }
}
```

## Rate Limiting

- Auth service: 60 requests/minute per user via sliding window
- Login attempts: progressive lockout (5 fails → 30 min)
- Use `rate_limit_buckets` table for persistent rate limiting

## CORS & Headers

- Encore handles CORS configuration
- Set `Secure`, `HttpOnly`, `SameSite=Strict` on all cookies
- Use `shared.Cookie` utilities for cookie management

## Clockee-Specific Security

- **Webhook verification**: Validate Stripe signatures, Meta app secrets, Telegram tokens
- **Encrypted storage**: OAuth tokens, API keys, TOTP secrets stored with JWE encryption
- **Audit trail**: All security events logged to `security_events` table (immutable)
- **Token reuse detection**: `auth_detect_token_reuse()` DB function poisons entire token family on replay
- **Device trust**: Trusted device fingerprinting for reduced 2FA prompts
