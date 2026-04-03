---
name: security-hardening
description: Security patterns – OWASP, auth, injection, secrets for Go/React
compatibility: opencode
metadata:
  audience: developers
  workflow: security
  tags: [security, owasp, auth, injection, xss, idor]
---

# Security Hardening Skill (v2 – Red Team Patterns)

## IDOR Prevention (golden)
```go
// Always fetch + check ownership in one step
func (s *Service) GetResource(ctx context.Context, id string) (*Resource, error) {
    uid := string(auth.UserID())
    var r Resource
    err := db.QueryRow(ctx,
        `SELECT id, owner_id, name FROM resources WHERE id = $1`,
        id,
    ).Scan(&r.ID, &r.OwnerID, &r.Name)
    if errors.Is(err, sql.ErrNoRows) { return nil, errs.B().Code(errs.NotFound).Err() }
    if r.OwnerID != uid { return nil, errs.B().Code(errs.PermissionDenied).Err() }
    return &r, nil
}
```

## SQL Injection Prevention (golden)
```go
// ✅ Always: parameterised queries
db.QueryRow(ctx, `SELECT * FROM users WHERE id = $1`, userID)

// ❌ Never: string concatenation
// db.QueryRow(ctx, `SELECT * FROM users WHERE id = '` + userID + `'`)
```

## XSS Prevention (React)
```tsx
// ✅ JSX text nodes are safe
<p>{userContent}</p>

// ❌ Only with explicit sanitisation
import DOMPurify from "dompurify"
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />
```

## Input Validation (golden)
```go
func validate(req *CreateReq) error {
    req.Name = strings.TrimSpace(req.Name)
    switch {
    case len(req.Name) == 0:   return errs.B().Code(errs.InvalidArgument).Msg("name required").Err()
    case len(req.Name) > 100:  return errs.B().Code(errs.InvalidArgument).Msg("name too long").Err()
    }
    return nil
}
```

## No PII/Secrets in Logs
```go
// ❌ Never
// rlog.Info("user auth", "token", token, "password", req.Password)

// ✅ Only
rlog.Info("user authenticated", "user_id", uid, "ip", clientIP)
```
