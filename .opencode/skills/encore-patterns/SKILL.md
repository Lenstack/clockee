---
name: encore-patterns
description: Encore.go production patterns — service declaration, API auth levels, migrations, secrets
license: MIT
compatibility: opencode
---

# Encore.go Patterns Skill

## Service Declaration

```go
//encore:service
type Service struct {
    db  *sqldb.Database
    // Add injected dependencies here
}

func initService() (*Service, error) {
    return &Service{db: sqldb.Named("mydb")}, nil
}
```

## API Auth Levels

```go
//encore:api public  method=GET  path=/public       ← no auth required
//encore:api auth    method=POST path=/protected     ← requires valid auth token
//encore:api private method=POST path=/internal      ← only callable by other services
```

## Migrations (additive ONLY)

```sql
-- ✅ ALLOWED: additive changes
ALTER TABLE resources ADD COLUMN description TEXT;
CREATE INDEX idx_resources_owner ON resources(owner_id);

-- ❌ FORBIDDEN: destructive changes
ALTER TABLE resources DROP COLUMN old_field;
ALTER TABLE resources RENAME COLUMN old TO new;
DROP TABLE old_table;
```

## Secrets

```go
// Declare at package level
var secrets struct {
    StripeKey   string
    SendgridKey string
}

// Use directly — never os.Getenv
client := stripe.New(secrets.StripeKey)
```

## Auth

```go
func (s *Service) GetMyProfile(ctx context.Context) (*Profile, error) {
    uid := auth.UserID(ctx) // always present on //encore:api auth endpoints
    return s.store.getProfile(ctx, string(uid))
}
```
