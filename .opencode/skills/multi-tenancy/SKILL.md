---
name: multi-tenancy
summary: "Multi-tenant architecture — org scoping, RBAC, invitations, franchise hierarchy, data isolation."
token_hint: full
compatibility: opencode
---

# Multi-Tenancy — Clockee

## Architecture

- **Service**: `organizations/` manages tenants, members, invitations, feature flags
- **Database isolation**: Each Encore service has its own PostgreSQL database — no shared tables
- **Org scoping**: Every query filtered by `organization_id`
- **Frontend routing**: `/:org/dashboard`, `/:org/settings` — org in URL path

## Organization Model

```go
type Organization struct {
    ID                string    `db:"id"`
    Name              string    `db:"name"`
    Slug              string    `db:"slug"`              // URL-friendly identifier
    Email             string    `db:"email"`
    Phone             string    `db:"phone"`
    Country           string    `db:"country"`
    Industry          string    `db:"industry"`
    Plan              string    `db:"plan"`              // free, basic, pro, enterprise
    StripeCustomerID  string    `db:"stripe_customer_id"`
    Status            string    `db:"status"`            // active, suspended, deleted
    OnboardingComplete bool     `db:"onboarding_complete"`
    CreatedAt         time.Time `db:"created_at"`
}
```

## RBAC Membership

```go
type Member struct {
    ID             string    `db:"id"`
    OrganizationID string    `db:"organization_id"`
    UserID         string    `db:"user_id"`
    Role           string    `db:"role"`            // owner, admin, manager, member, viewer
    Permissions    JSONB     `db:"permissions"`     // granular overrides
    Status         string    `db:"status"`          // active, suspended
    JoinedAt       time.Time `db:"joined_at"`
}
```

### Role Permissions

| Role | Can Do |
|------|--------|
| `owner` | Everything, including billing and deleting org |
| `admin` | Everything except billing and deleting org |
| `manager` | Manage staff, services, appointments, customers |
| `member` | View and manage own appointments, customers |
| `viewer` | Read-only access to dashboard and reports |

## Organization Resolution Flow

```
1. Extract :org slug from URL path
2. Get user's organizations from session (auth/me)
3. Find matching org by slug
4. If not found → redirect to /orgs
5. If onboarding incomplete → redirect to /:org/onboarding
6. If not subscribed → redirect to /:org/subscribe
7. Set current org ID in context for all API calls
```

## Backend Org Validation

```go
func (s *Server) resolveOrg(ctx context.Context, userID, orgID string) (string, error) {
    // Verify user is an active member of the organization
    var exists bool
    err := sqldb.QueryRow(ctx, `
        SELECT EXISTS(
            SELECT 1 FROM members
            WHERE user_id = $1 AND organization_id = $2 AND status = 'active'
        )
    `, userID, orgID).Scan(&exists)

    if err != nil || !exists {
        return "", errs.B().Code(errs.PermissionDenied).Msg("access denied to organization").Err()
    }
    return orgID, nil
}
```

## Invitation Flow

```go
// 1. Owner/admin creates invitation
func (s *Server) CreateInvitation(ctx context.Context, req *dto.CreateInvitationRequest) (*dto.InvitationResponse, error) {
    token := uuid.New().String()
    hashedToken := shared.BcryptHash(token)

    sqldb.Exec(ctx, `
        INSERT INTO invitations (id, organization_id, email, role, hashed_token, expires_at, created_at)
        VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '7 days', NOW())
    `, id, orgID, req.Email, req.Role, hashedToken)

    // Send invitation email
    shared.SendEmail(req.Email, "You're invited to "+orgName, invitationURL)
}

// 2. User accepts invitation
func (s *Server) AcceptInvitation(ctx context.Context, req *dto.AcceptInvitationRequest) error {
    // Verify token, check expiry, create member record, mark invitation accepted
}
```

## Feature Flags

```go
// Platform-level flags with per-org overrides
type FeatureFlag struct {
    ID          string `db:"id"`
    Key         string `db:"key"`          // "ai_booking", "advanced_analytics"
    Description string `db:"description"`
    DefaultOn   bool   `db:"default_on"`
    PlanLevel   string `db:"plan_level"`   // "free", "basic", "pro", "enterprise"
}

// Check if org has feature
func (s *Server) hasFeature(ctx context.Context, orgID, featureKey string) (bool, error) {
    // Check org-specific override first, then fall back to plan default
}
```

## Franchise Hierarchy

```sql
-- Parent-child org relationship
ALTER TABLE organizations ADD COLUMN parent_organization_id UUID REFERENCES organizations(id);
ALTER TABLE organizations ADD COLUMN org_type TEXT DEFAULT 'standalone' CHECK (org_type IN ('standalone', 'franchise', 'headquarters'));
```

## Rules

1. **Every query scoped to org** — `WHERE organization_id = $1` in every query
2. **Never trust client org ID** — validate membership from JWT
3. **Soft deletes** — `status = 'deleted'`, never `DELETE`
4. **Invitation tokens hashed** — bcrypt before storage
5. **Feature flags** — check org override first, then plan default
6. **Frontend guards** — two-layer: auth check → org check → onboarding → subscription
