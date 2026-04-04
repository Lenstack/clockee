---
name: oauth-social-auth
description: OAuth 2.0 social authentication — 8 providers, PKCE S256, callback handling, account linking, token refresh.
summary: "shared/oauth.go (282 lines) — IOAuthClient interface, 8 providers (Google, Facebook, Discord, GitHub, Twitter, LinkedIn, Microsoft, Apple), state generation, token exchange, user info mapping."
token_hint: full
compatibility: opencode
---

# OAuth & Social Auth — Clockee

## Architecture

**File**: `shared/oauth.go` (282 lines)

Clockee supports 8 OAuth providers through a unified `IOAuthClient` interface:

| Provider | User ID Field | Email Field | Avatar Field | PKCE |
|----------|--------------|-------------|--------------|------|
| Google | `sub` | `email` | `picture` | Yes |
| Facebook | `id` | `email` | `picture.data.url` | No |
| Discord | `id` | `email` | `cdn.discordapp.com/avatars/...` | No |
| GitHub | `id` | `email` | `avatar_url` | No |
| Twitter | `id_str` | `email` | `profile_image_url_https` | No |
| LinkedIn | `id` | `email` | `pictureUrl` | No |
| Microsoft | `id` | `userPrincipalName` | `graph.microsoft.com/.../photo/$value` | No |
| Apple | `sub` | `email` | `picture` | Yes |

## Provider Configuration

```go
type OAuthProviderConfig struct {
    ClientId          string
    ClientSecret      string
    RedirectUrl       string
    Scopes            []string
    AuthUrl           string
    TokenUrl          string
    UserInfoUrl       string
    UsePKCE           bool              // Google and Apple use PKCE
    AuthStyle         oauth2.AuthStyle
    AllowRefresh      bool
    TokenExpiryBuffer time.Duration
}
```

## Client Setup

```go
import "encore.app/server/shared"

client := shared.NewOAuthClient(
    shared.OAuthWithStateExpiry(time.Minute),
    shared.OAuthWithProviders(
        shared.OAuthProvider{
            Name: "google",
            Config: shared.OAuthProviderConfig{
                ClientId:     config.Secret("GoogleClientID"),
                ClientSecret: config.Secret("GoogleClientSecret"),
                RedirectUrl:  "https://app.clockee.com/auth/callback/google",
                Scopes:       []string{"openid", "email", "profile"},
                AuthUrl:      "https://accounts.google.com/o/oauth2/v2/auth",
                TokenUrl:     "https://oauth2.googleapis.com/token",
                UserInfoUrl:  "https://openidconnect.googleapis.com/v1/userinfo",
                UsePKCE:      true,
                AuthStyle:    oauth2.AuthStyleInParams,
            },
        },
        shared.OAuthProvider{
            Name: "discord",
            Config: shared.OAuthProviderConfig{
                ClientId:     config.Secret("DiscordClientID"),
                ClientSecret: config.Secret("DiscordClientSecret"),
                RedirectUrl:  "https://app.clockee.com/auth/callback/discord",
                Scopes:       []string{"identify", "email"},
                AuthUrl:      "https://discord.com/api/oauth2/authorize",
                TokenUrl:     "https://discord.com/api/oauth2/token",
                UserInfoUrl:  "https://discord.com/api/users/@me",
                AuthStyle:    oauth2.AuthStyleInParams,
            },
        },
    ),
)
```

## OAuth Flow

### 1. Get Auth URL (Frontend → Backend)

```go
//encore:api public method=POST path=/auth/sign_in/social
func (s *Server) SignInSocial(ctx context.Context, req *dto.SocialSignInRequest) (*dto.SocialSignInResponse, error) {
    authURL, err := s.oauthClient.OAuthGetAuthURL(req.Provider)
    if err != nil {
        return nil, errs.B().Code(errs.InvalidArgument).Msg("unsupported provider").Err()
    }
    return &dto.SocialSignInResponse{RedirectURL: authURL}, nil
}
```

### 2. Handle Callback (Provider → Backend → Frontend)

```go
//encore:api public raw method=GET path=/auth/sign_in/callback/:provider
func (s *Server) SocialCallback(w http.ResponseWriter, r *http.Request) {
    provider := mux.Vars(r)["provider"]
    code := r.URL.Query().Get("code")
    state := r.URL.Query().Get("state")

    // Exchange code for tokens + get user info
    userInfo, err := s.oauthClient.OAuthCallback(provider, code)
    if err != nil {
        http.Redirect(w, r, frontendURL+"/sign-in?error=oauth_failed", http.StatusFound)
        return
    }

    // Find or create user account
    user, err := s.findOrCreateUser(r.Context(), userInfo)
    if err != nil {
        http.Redirect(w, r, frontendURL+"/sign-in?error=account_error", http.StatusFound)
        return
    }

    // Generate JWT tokens
    accessToken, refreshToken, expiresAt, err := s.generateTokens(user)
    if err != nil {
        http.Redirect(w, r, frontendURL+"/sign-in?error=token_error", http.StatusFound)
        return
    }

    // Set cookies and redirect to frontend
    shared.SetAuthCookies(w, accessToken, refreshToken, expiresAt)
    http.Redirect(w, r, frontendURL+"/orgs", http.StatusFound)
}
```

### 3. Token Refresh

```go
tokenInfo, err := s.oauthClient.OAuthRefreshToken(provider, storedRefreshToken)
if err != nil {
    // Token expired or revoked — require re-auth
    return nil, errs.B().Code(errs.Unauthenticated).Msg("oauth token expired").Err()
}

// Update stored tokens (encrypt before saving)
encrypted := shared.JWEEncrypt(tokenInfo.AccessToken)
sqldb.Exec(ctx, `UPDATE oauth_tokens SET access_token = $1 WHERE user_id = $2`, encrypted, userID)
```

### 4. Token Revoke (Sign Out)

```go
err := s.oauthClient.OAuthRevokeToken(provider, accessToken)
if err != nil {
    rlog.Warn("failed to revoke oauth token", "provider", provider, "error", err)
    // Don't fail sign-out — local session is still cleared
}
```

## User Info Mapping

Each provider maps differently to `OAuthUserInformation`:

```go
// Google
userInformation["sub"]          → Id
userInformation["name"]         → Name
userInformation["email"]        → Email
userInformation["picture"]      → Avatar
userInformation["email_verified"] → EmailVerified

// Discord
userInformation["id"]           → Id
userInformation["username"]     → Name
userInformation["email"]        → Email
"https://cdn.discordapp.com/avatars/" + id + "/" + avatar + ".png" → Avatar

// GitHub
userInformation["id"]           → Id
userInformation["name"]         → Name
userInformation["email"]        → Email
userInformation["avatar_url"]   → Avatar
```

## State Generation

```go
// 32-byte random state, 1-minute expiry
func (o *OAuthClient) genStateOAuth() (string, time.Time, error) {
    token := make([]byte, 32)
    rand.Read(token)
    state := base64.URLEncoding.EncodeToString(token)
    return state, time.Now().Add(time.Minute), nil
}
```

## Rules

1. **Always verify state** — prevent CSRF attacks on OAuth flow
2. **Encrypt OAuth tokens** — use `shared.JWEEncrypt()` before storing in DB
3. **Handle missing email** — some providers (GitHub) may not return email
4. **Account linking** — match by email to link social accounts to existing users
5. **PKCE for Google/Apple** — use `UsePKCE: true` for these providers
6. **Token expiry buffer** — refresh tokens before expiry (default 5 min buffer)
7. **Graceful revoke failures** — don't fail sign-out if provider revoke fails
