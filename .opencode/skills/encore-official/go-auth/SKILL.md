---
name: encore-go-auth
description: Implement authentication with Encore Go.
summary: "//encore:authhandler, JWT validation, API key auth, cookie auth, service-to-service auth, test auth override."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore Go Authentication

## Create an Auth Handler

```go
package auth

import (
    "context"
    "encore.dev/beta/auth"
    "encore.dev/beta/errs"
)

type AuthParams struct {
    Authorization string `header:"Authorization"`
}

type AuthData struct {
    UserID string
    Email  string
    Role   string
}

//encore:authhandler
func Authenticate(ctx context.Context, params *AuthParams) (auth.UID, *AuthData, error) {
    token := strings.TrimPrefix(params.Authorization, "Bearer ")
    
    payload, err := verifyToken(token)
    if err != nil {
        return "", nil, &errs.Error{
            Code:    errs.Unauthenticated,
            Message: "invalid token",
        }
    }
    
    return auth.UID(payload.UserID), &AuthData{
        UserID: payload.UserID,
        Email:  payload.Email,
        Role:   payload.Role,
    }, nil
}
```

## Protect Endpoints

```go
// Protected - requires authentication
//encore:api auth method=GET path=/profile
func GetProfile(ctx context.Context) (*Profile, error) {
    // Only authenticated users reach here
}

// Public - no authentication required
//encore:api public method=GET path=/health
func Health(ctx context.Context) (*HealthResponse, error) {
    return &HealthResponse{Status: "ok"}, nil
}
```

## Access Auth Data

```go
import (
    "encore.dev/beta/auth"
    myauth "myapp/auth"
)

//encore:api auth method=GET path=/profile
func GetProfile(ctx context.Context) (*Profile, error) {
    userID, ok := auth.UserID()
    data := auth.Data().(*myauth.AuthData)
    
    return &Profile{
        UserID: string(userID),
        Email:  data.Email,
        Role:   data.Role,
    }, nil
}
```

## Auth Handler Behavior

| Scenario | Returns | Result |
|----------|---------|--------|
| Valid credentials | `(uid, data, nil)` | Request authenticated |
| Invalid credentials | `("", nil, err)` with `errs.Unauthenticated` | 401 response |
| Other error | `("", nil, err)` | Request aborted |

## JWT Token Validation

```go
import "github.com/golang-jwt/jwt/v5"

var secrets struct {
    JWTSecret string
}

func verifyToken(tokenString string) (*Claims, error) {
    token, err := jwt.ParseWithClaims(tokenString, &Claims{}, func(t *jwt.Token) (interface{}, error) {
        return []byte(secrets.JWTSecret), nil
    })
    if err != nil {
        return nil, err
    }
    claims, ok := token.Claims.(*Claims)
    if !ok || !token.Valid {
        return nil, errors.New("invalid token")
    }
    return claims, nil
}
```

## Multi-Source Auth

```go
type AuthParams struct {
    SessionCookie *http.Cookie `cookie:"session"`
    Authorization string       `header:"Authorization"`
    ClientID      string       `query:"client_id"`
}

//encore:authhandler
func Authenticate(ctx context.Context, params *AuthParams) (auth.UID, *AuthData, error) {
    if params.SessionCookie != nil {
        return authenticateWithSession(ctx, params.SessionCookie.Value)
    }
    if params.Authorization != "" {
        return authenticateWithToken(ctx, params.Authorization)
    }
    return "", nil, &errs.Error{Code: errs.Unauthenticated, Message: "no credentials"}
}
```

## Service-to-Service Auth

Auth data automatically propagates in internal service calls:

```go
// Auth is automatically propagated to this call
profile, err := user.GetProfile(ctx)
```

## Testing with Auth

```go
import (
    "encore.dev/beta/auth"
    myauth "myapp/auth"
)

func TestGetProfile(t *testing.T) {
    ctx := auth.WithContext(
        context.Background(),
        auth.UID("test-user-123"),
        &myauth.AuthData{
            UserID: "test-user-123",
            Email:  "test@example.com",
            Role:   "user",
        },
    )

    profile, err := user.GetProfile(ctx)
    // ...
}
```

## Guidelines

- Only one `//encore:authhandler` per application
- Return `auth.UID` first, custom `AuthData` second
- Use `auth.UserID()` and `auth.Data()` in endpoints
- Auth propagates automatically in service-to-service calls
- Use `auth.WithContext()` to override auth in tests
- Keep auth handlers fast — they run on every authenticated request
