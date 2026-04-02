---
name: security-hardening
description: Security patterns and checklist for Go/Encore/React stack
compatibility: opencode
metadata:
  audience: developers
  workflow: security
  tags: [security, owasp, auth, injection]
---

# Security Hardening Skill

## Input Validation (Go)
```go
func validateCreateRequest(req *CreateProductRequest) error {
    if strings.TrimSpace(req.Name) == "" {
        return errs.B().Code(errs.InvalidArgument).Msg("name is required").Err()
    }
    if len(req.Name) > 100 {
        return errs.B().Code(errs.InvalidArgument).Msg("name exceeds 100 chars").Err()
    }
    if req.Price < 0 {
        return errs.B().Code(errs.InvalidArgument).Msg("price must be non-negative").Err()
    }
    return nil
}
```

## Object-Level Auth (always check ownership)
```go
func (s *Service) GetMyResource(ctx context.Context, id string) (*Resource, error) {
    uid := auth.UserID()
    r, err := s.getByID(ctx, id)
    if err != nil { return nil, err }
    if r.OwnerID != string(uid) {
        return nil, errs.B().Code(errs.PermissionDenied).Err()
    }
    return r, nil
}
```

## Never Log Sensitive Fields
```go
// ❌ Bad
rlog.Info("user login", "password", req.Password, "token", token)

// ✅ Good
rlog.Info("user login", "user_id", uid, "ip", clientIP)
```

## React XSS Prevention
```tsx
// ❌ Never do this
<div dangerouslySetInnerHTML={{ __html: userContent }} />

// ✅ Render user content as text
<p>{userContent}</p>

// ✅ If HTML is needed, sanitise first
import DOMPurify from "dompurify"
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(userContent) }} />
```

## CORS (Encore handles, but verify)
Encore restricts cross-origin by default. If you need to allow a frontend domain,
configure it in `encore.app` – never allow `*` in production.

