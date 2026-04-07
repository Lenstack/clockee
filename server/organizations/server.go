package organizations

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

// =============================================================================
// CONFIGURATION & INITIALIZATION
// =============================================================================

var (
	db              = sqldb.NewDatabase("organizations", sqldb.DatabaseConfig{Migrations: "./migrations"})
	orgCacheManager = cache.NewCluster("cache-organizations", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

// =============================================================================
// PUBSUB SUBSCRIPTIONS - Encore Best Practices
// =============================================================================

// Subscribe to UserEventTopic to receive user lifecycle events from auth service
// Uses Encore's recommended retry policy with exponential backoff
// Note: Using pointer type *events.AuthEvent as per Encore documentation
var _ = pubsub.NewSubscription(topics.UserEventTopic, "organizations-user-events", pubsub.SubscriptionConfig[*events.AuthEvent]{
	Handler: ProcessUserEvent,
	// Retry up to 5 times with exponential backoff (10s to 5min)
	// After max retries, messages go to DLQ for manual inspection
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: 10 * time.Second,
		MaxBackoff: 5 * time.Minute,
	},
	// 60 second acknowledge deadline for complex cache operations
	AckDeadline: 60 * time.Second,
})

// Cache for user data (populated via pub/sub from auth service)
var userCache = cache.NewStringKeyspace[string](orgCacheManager, cache.KeyspaceConfig{
	KeyPattern:    "org_user",
	DefaultExpiry: cache.ExpireIn(24 * time.Hour),
})

// ProcessUserEvent handles user lifecycle events from auth service
// Caches user data for member list without direct DB queries
// Implements idempotency using EventID from BaseEvent
func ProcessUserEvent(ctx context.Context, event *events.AuthEvent) error {
	// Log event for observability
	rlog.Info("Processing user event",
		"event_type", event.EventType,
		"event_id", event.EventID,
		"correlation_id", event.CorrelationID,
	)

	switch event.EventType {
	case events.EventUserCreated:
		if event.UserCreatedPayload != nil {
			// Idempotency: check if already cached
			if _, err := userCache.Get(ctx, event.UserCreatedPayload.UserID); err == nil {
				rlog.Debug("User already cached, skipping", "user_id", event.UserCreatedPayload.UserID)
				return nil
			}
			userData := fmt.Sprintf("%s|%s", event.UserCreatedPayload.Email, event.UserCreatedPayload.Name)
			if err := userCache.Set(ctx, event.UserCreatedPayload.UserID, userData); err != nil {
				rlog.Error("Failed to cache user", "error", err, "user_id", event.UserCreatedPayload.UserID)
				return err
			}
			rlog.Info("Cached user from event", "user_id", event.UserCreatedPayload.UserID)
		}

	case events.EventUserUpdated:
		if event.UserUpdatedPayload != nil {
			// Get existing data and update only provided fields
			existing, _ := userCache.Get(ctx, event.UserUpdatedPayload.UserID)
			parts := strings.SplitN(existing, "|", 2)
			email := event.UserUpdatedPayload.Email
			name := event.UserUpdatedPayload.Name
			if email == "" && len(parts) > 0 {
				email = parts[0]
			}
			if name == "" && len(parts) > 1 {
				name = parts[1]
			}
			userData := fmt.Sprintf("%s|%s", email, name)
			if err := userCache.Set(ctx, event.UserUpdatedPayload.UserID, userData); err != nil {
				rlog.Error("Failed to update user cache", "error", err, "user_id", event.UserUpdatedPayload.UserID)
				return err
			}
			rlog.Info("Updated user cache from event", "user_id", event.UserUpdatedPayload.UserID)
		}

	case events.EventUserDeleted:
		if event.UserDeletedPayload != nil {
			if _, err := userCache.Delete(ctx, event.UserDeletedPayload.UserID); err != nil {
				rlog.Error("Failed to delete user from cache", "error", err, "user_id", event.UserDeletedPayload.UserID)
				// Don't fail - cache cleanup is best effort
			}
			rlog.Info("Removed user from cache", "user_id", event.UserDeletedPayload.UserID)
		}

	case events.EventUserLoggedIn:
		// Optional: track last login for audit
		if event.UserLoggedInPayload != nil {
			rlog.Debug("User logged in", "user_id", event.UserLoggedInPayload.UserID, "session_id", event.UserLoggedInPayload.SessionID)
		}

	case events.EventUserLoggedOut:
		// Optional: handle logout cleanup
		if event.UserLoggedOutPayload != nil {
			rlog.Debug("User logged out", "user_id", event.UserLoggedOutPayload.UserID)
		}

	default:
		rlog.Debug("Received unhandled user event", "event_type", event.EventType)
	}
	return nil
}

// getUserInfo retrieves user email and name from cache (or falls back to query)
func getUserInfo(ctx context.Context, userID string) (email, name string, err error) {
	// First check cache
	if cached, err := userCache.Get(ctx, userID); err == nil && cached != "" {
		parts := strings.SplitN(cached, "|", 2)
		if len(parts) == 2 {
			return parts[0], parts[1], nil
		}
	}
	// Fallback: query auth service users table (for backward compatibility during migration)
	// In production, this should call the authentication service API
	err = db.QueryRow(ctx, "SELECT email, COALESCE(name, '') FROM users WHERE id = $1", userID).Scan(&email, &name)
	return
}

// getUserEmail retrieves just the email from cache or DB
func getUserEmail(ctx context.Context, userID string) (string, error) {
	// First check cache
	if cached, err := userCache.Get(ctx, userID); err == nil && cached != "" {
		parts := strings.SplitN(cached, "|", 2)
		if len(parts) > 0 {
			return parts[0], nil
		}
	}
	// Fallback
	var email string
	err := db.QueryRow(ctx, "SELECT email FROM users WHERE id = $1", userID).Scan(&email)
	return email, err
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

func toLower(s string) string {
	return strings.ToLower(s)
}

// =============================================================================
// ORGANIZATION ENDPOINTS
// =============================================================================

// encore:api auth method=POST path=/organizations
func CreateOrganization(ctx context.Context, req *dto.CreateOrganizationRequest) (*dto.CreateOrganizationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Check slug uniqueness
	slug := toLower(req.Slug)
	var count int
	err = tx.QueryRow(ctx, `SELECT COUNT(*) FROM organizations WHERE slug = $1 AND deleted_at IS NULL`, slug).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check slug: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("slug already exists")
	}

	now := time.Now()
	orgID := uuid.NewString()
	_, err = tx.Exec(ctx, `
		INSERT INTO organizations (id, name, slug, timezone, locale, plan, status, owner_user_id, onboarding_completed, created_at, updated_at)
		VALUES ($1, $2, $3, 'UTC', 'en', 'free', 'onboarding', $4, FALSE, $5, $6)`,
		orgID, req.Name, slug, userIDStr, now, now)
	if err != nil {
		return nil, errors.New("failed to create organization: " + err.Error())
	}

	// Create owner membership with full permissions
	memberID := uuid.NewString()
	permissions := []string{"admin", "manage_members", "manage_billing", "manage_settings"}
	permsJSON, _ := json.Marshal(permissions)
	_, err = tx.Exec(ctx, `
		INSERT INTO members (id, organization_id, user_id, role, permissions, joined_at, created_at, updated_at)
		VALUES ($1, $2, $3, 'owner', $4, $5, $6, $7)`,
		memberID, orgID, userIDStr, permsJSON, now, now, now)
	if err != nil {
		return nil, errors.New("failed to create owner membership: " + err.Error())
	}

	// Note: Audit log entry temporarily disabled - requires partition setup
	// TODO: Add audit logging after partition function is called
	// _, _ = tx.Exec(ctx, `
	// 	INSERT INTO audit_logs (id, organization_id, user_id, action, entity_type, entity_id, new_data, created_at)
	// 	VALUES ($1, $2, $3, 'create', 'organization', $4, $5, $6)`,
	// 	uuid.NewString(), orgID, userIDStr, orgID, json.RawMessage(`{"name":"`+req.Name+`"}`), now)

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish organization.created event
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewOrgCreatedEvent(
		orgID,     // organizationID
		req.Name,  // name
		userIDStr, // ownerUserID
		"free",    // plan
	))

	return &dto.CreateOrganizationResponse{
		Code:    201,
		Message: "organization created successfully",
		ID:      orgID,
	}, nil
}

// encore:api auth method=GET path=/organizations
func GetOrganizations(ctx context.Context, req *dto.GetOrganizationsRequest) (*dto.GetOrganizationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err := db.QueryRow(ctx, `
		SELECT COUNT(DISTINCT o.id)
		FROM organizations o
		INNER JOIN members m ON m.organization_id = o.id
		WHERE m.user_id = $1 AND o.deleted_at IS NULL AND m.deleted_at IS NULL
	`, userIDStr).Scan(&total)
	if err != nil {
		return nil, err
	}

	rows, err := db.Query(ctx, `
		SELECT o.id, o.name, o.slug, o.logo_url, o.website, o.phone, o.email, o.timezone, o.locale,
		       o.plan, o.status, o.onboarding_completed, o.stripe_customer_id, o.stripe_account_id,
		       o.created_at, o.updated_at,
		       m.role,
		       COALESCE(
		           (SELECT ARRAY_AGG(p) FROM jsonb_array_elements_text(m.permissions) AS p),
		           '{}'::TEXT[]
		       ) AS permissions
		FROM organizations o
		JOIN members m ON o.id = m.organization_id
		WHERE m.user_id = $1 AND o.deleted_at IS NULL AND m.deleted_at IS NULL
		ORDER BY o.name ASC
		LIMIT $2 OFFSET $3
	`, userIDStr, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch organizations: " + err.Error())
	}
	defer rows.Close()

	// Create a response struct for the list item since the entity doesn't have all fields
	type OrganizationListItem struct {
		ID                  string     `json:"id"`
		Name                string     `json:"name"`
		Slug                string     `json:"slug"`
		LogoURL             *string    `json:"logo_url,omitempty"`
		Website             *string    `json:"website,omitempty"`
		Phone               *string    `json:"phone,omitempty"`
		Email               *string    `json:"email,omitempty"`
		Timezone            string     `json:"timezone"`
		Locale              string     `json:"locale"`
		Plan                string     `json:"plan"`
		Status              string     `json:"status"`
		OnboardingCompleted bool       `json:"onboarding_completed"`
		StripeCustomerID    *string    `json:"stripe_customer_id,omitempty"`
		StripeAccountID     *string    `json:"stripe_account_id,omitempty"`
		CreatedAt           *time.Time `json:"created_at,omitempty"`
		UpdatedAt           *time.Time `json:"updated_at,omitempty"`
		Role                string     `json:"role"`
		Permissions         []string   `json:"permissions,omitempty"`
	}

	organizations := []*dto.OrganizationItem{}
	for rows.Next() {
		var org dto.OrganizationItem
		err := rows.Scan(
			&org.ID, &org.Name, &org.Slug, &org.LogoURL, &org.Website, &org.Phone, &org.Email,
			&org.Timezone, &org.Locale, &org.Plan, &org.Status, &org.OnboardingCompleted,
			&org.StripeCustomerID, &org.StripeAccountID,
			&org.CreatedAt, &org.UpdatedAt,
			&org.Role, &org.Permissions,
		)
		if err != nil {
			return nil, errors.New("failed to scan organization: " + err.Error())
		}
		organizations = append(organizations, &org)
	}

	pagination := pageReq.BuildResponse(total)
	return &dto.GetOrganizationsResponse{
		Code:          200,
		Message:       "organizations retrieved successfully",
		Organizations: organizations,
		Pagination:    pagination,
	}, nil
}

// encore:api auth method=GET path=/organizations/:organizationId
func GetOrganization(ctx context.Context, organizationId string) (*dto.GetOrganizationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members
		WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	// Create a response struct to match the query
	type OrganizationResponse struct {
		ID                  string     `json:"id"`
		Name                string     `json:"name"`
		Slug                string     `json:"slug"`
		LogoURL             *string    `json:"logo_url,omitempty"`
		Website             *string    `json:"website,omitempty"`
		Phone               *string    `json:"phone,omitempty"`
		Timezone            string     `json:"timezone"`
		Locale              string     `json:"locale"`
		Plan                string     `json:"plan"`
		Status              string     `json:"status"`
		OnboardingCompleted bool       `json:"onboarding_completed"`
		StripeCustomerID    *string    `json:"stripe_customer_id,omitempty"`
		StripeAccountID     *string    `json:"stripe_account_id,omitempty"`
		Metadata            []byte     `json:"metadata,omitempty"`
		Settings            []byte     `json:"settings,omitempty"`
		CreatedAt           *time.Time `json:"created_at,omitempty"`
		UpdatedAt           *time.Time `json:"updated_at,omitempty"`
	}

	var org dto.OrganizationResponse
	err = db.QueryRow(ctx, `
		SELECT id, name, slug, logo_url, website, phone, timezone, locale,
		       plan, status, onboarding_completed, stripe_customer_id, stripe_account_id,
		       metadata, settings, created_at, updated_at
		FROM organizations WHERE id = $1 AND deleted_at IS NULL
	`, organizationId).Scan(
		&org.ID, &org.Name, &org.Slug, &org.LogoURL, &org.Website, &org.Phone, &org.Timezone, &org.Locale,
		&org.OnboardingCompleted, &org.StripeCustomerID, &org.StripeAccountID,
		&org.Metadata, &org.Settings, &org.CreatedAt, &org.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("organization not found")
		}
		return nil, errors.New("failed to fetch organization: " + err.Error())
	}

	return &dto.GetOrganizationResponse{
		Code:         200,
		Message:      "organization retrieved successfully",
		Organization: &org,
	}, nil
}

// encore:api auth method=PATCH path=/organizations/:organizationId
func UpdateOrganization(ctx context.Context, organizationId string, req *dto.UpdateOrganizationRequest) (*dto.UpdateOrganizationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify admin/owner role
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can update organizations")
	}

	// Build dynamic update query
	updates := []string{}
	args := []any{}
	argIndex := 1
	updatedFields := []string{}

	if req.Name != "" {
		updates = append(updates, "name = $"+string(rune('0'+argIndex)))
		args = append(args, req.Name)
		argIndex++
		updatedFields = append(updatedFields, "name")
	}
	if req.Slug != "" {
		slug := toLower(req.Slug)
		// Check slug uniqueness
		var count int
		err = tx.QueryRow(ctx, `SELECT COUNT(*) FROM organizations WHERE slug = $1 AND id != $2 AND deleted_at IS NULL`, slug, organizationId).Scan(&count)
		if err != nil {
			return nil, errors.New("failed to check slug: " + err.Error())
		}
		if count > 0 {
			return nil, errors.New("slug already exists")
		}
		updates = append(updates, "slug = $"+string(rune('0'+argIndex)))
		args = append(args, slug)
		argIndex++
	}
	if req.Image != "" {
		updates = append(updates, "logo_url = $"+string(rune('0'+argIndex)))
		args = append(args, req.Image)
		argIndex++
		updatedFields = append(updatedFields, "logo_url")
	}
	if req.Website != "" {
		updates = append(updates, "website = $"+string(rune('0'+argIndex)))
		args = append(args, req.Website)
		argIndex++
		updatedFields = append(updatedFields, "website")
	}
	if req.Phone != "" {
		updates = append(updates, "phone = $"+string(rune('0'+argIndex)))
		args = append(args, req.Phone)
		argIndex++
		updatedFields = append(updatedFields, "phone")
	}
	if req.Timezone != "" {
		updates = append(updates, "timezone = $"+string(rune('0'+argIndex)))
		args = append(args, req.Timezone)
		argIndex++
		updatedFields = append(updatedFields, "timezone")
	}
	if req.Locale != "" {
		updates = append(updates, "locale = $"+string(rune('0'+argIndex)))
		args = append(args, req.Locale)
		argIndex++
		updatedFields = append(updatedFields, "locale")
	}

	if len(updates) > 0 {
		updates = append(updates, "updated_at = NOW()")
		args = append(args, organizationId)

		query := "UPDATE organizations SET " + strings.Join(updates, ", ") + " WHERE id = $" + string(rune('0'+argIndex)) + " AND deleted_at IS NULL"
		_, err = tx.Exec(ctx, query, args...)
		if err != nil {
			return nil, errors.New("failed to update organization: " + err.Error())
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish organization.updated event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewOrgUpdated(organizationId, correlationID, events.OrgUpdatedPayload{
		OrganizationID: organizationId,
		UpdatedFields:  updatedFields,
	}))

	return &dto.UpdateOrganizationResponse{Code: 200, Message: "organization updated successfully"}, nil
}

// encore:api auth method=DELETE path=/organizations/:organizationId
func DeleteOrganization(ctx context.Context, organizationId string) (*dto.DeleteOrganizationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify owner role
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "owner" {
		return nil, errors.New("only owners can delete organizations")
	}

	now := time.Now()
	_, err = tx.Exec(ctx, `UPDATE organizations SET deleted_at = $1 WHERE id = $2 AND deleted_at IS NULL`, now, organizationId)
	if err != nil {
		return nil, errors.New("failed to delete organization: " + err.Error())
	}
	_, err = tx.Exec(ctx, `UPDATE members SET deleted_at = $1 WHERE organization_id = $2 AND deleted_at IS NULL`, now, organizationId)
	if err != nil {
		return nil, errors.New("failed to delete organization members: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish organization.deleted event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewOrgDeleted(organizationId, correlationID, events.OrgDeletedPayload{
		OrganizationID: organizationId,
	}))

	return &dto.DeleteOrganizationResponse{Code: 200, Message: "organization deleted successfully"}, nil
}

// =============================================================================
// INVITATION ENDPOINTS
// =============================================================================

// encore:api auth method=POST path=/organizations/:organizationId/invite
func CreateInvitation(ctx context.Context, organizationId string, req *dto.CreateInvitationRequest) (*dto.CreateInvitationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify admin/owner role
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins and owners can create invitations")
	}

	// Check for existing pending invitation
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM invitations
		WHERE organization_id = $1 AND email = $2 AND status = 'pending' AND deleted_at IS NULL
	`, organizationId, req.Email).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check existing invitation: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("invitation already sent to this email")
	}

	token, _ := shared.GenerateRandomToken(32)
	hashedToken := shared.GenerateHashToken(token)
	now := time.Now()
	invitationID := uuid.NewString()

	_, err = tx.Exec(ctx, `
		INSERT INTO invitations (id, organization_id, inviter_id, email, role, status, token_hash, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, $8, $9)
	`, invitationID, organizationId, userIDStr, req.Email, req.Role, hashedToken, now.Add(7*24*time.Hour), now, now)
	if err != nil {
		return nil, errors.New("failed to create invitation: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish member.invited event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewMemberInvited(organizationId, correlationID, events.MemberInvitedPayload{
		OrganizationID: organizationId,
		InviteeEmail:   req.Email,
		Role:           req.Role,
		InvitedBy:      userIDStr,
	}))

	return &dto.CreateInvitationResponse{
		Code:    201,
		Message: "invitation created successfully",
		Token:   token, // In production, this would be part of email link
	}, nil
}

// encore:api auth method=GET path=/organizations/:organizationId/invites
func GetInvitations(ctx context.Context, organizationId string, req *dto.GetInvitationsRequest) (*dto.GetInvitationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err = db.QueryRow(ctx, `
		SELECT COUNT(*) FROM invitations
		WHERE organization_id = $1 AND status = 'pending' AND deleted_at IS NULL
	`, organizationId).Scan(&total)
	if err != nil {
		return nil, err
	}

	rows, err := db.Query(ctx, `
		SELECT id, organization_id, inviter_id, email, role, status, expires_at, created_at, updated_at
		FROM invitations
		WHERE organization_id = $1 AND status = 'pending' AND deleted_at IS NULL
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3
	`, organizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch invitations: " + err.Error())
	}
	defer rows.Close()

	var invitations []*entities.Invitation
	for rows.Next() {
		var inv entities.Invitation
		err := rows.Scan(&inv.ID, &inv.OrganizationID, &inv.InviterID, &inv.Email, &inv.Role, &inv.Status, &inv.ExpiresAt, &inv.CreatedAt, &inv.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan invitation: " + err.Error())
		}
		invitations = append(invitations, &inv)
	}

	pagination := pageReq.BuildResponse(total)
	return &dto.GetInvitationsResponse{
		Code:        200,
		Message:     "invitations retrieved successfully",
		Invitations: invitations,
		Pagination:  pagination,
	}, nil
}

// encore:api auth method=POST path=/organizations/:organizationId/invites/:inviteId/accept
func AcceptInvitation(ctx context.Context, organizationId string, inviteId string, req *dto.AcceptInvitationRequest) (*dto.AcceptInvitationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var invitation struct {
		ID        string
		Email     string
		Role      string
		Status    string
		ExpiresAt time.Time
	}
	err = tx.QueryRow(ctx, `
		SELECT id, email, role, status, expires_at
		FROM invitations WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, inviteId, organizationId).Scan(&invitation.ID, &invitation.Email, &invitation.Role, &invitation.Status, &invitation.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invitation not found")
		}
		return nil, errors.New("failed to fetch invitation: " + err.Error())
	}

	if invitation.Status != "pending" {
		return nil, errors.New("invitation is not pending")
	}
	if invitation.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("invitation has expired")
	}

	// Get user's email to verify it matches
	userEmail, err := getUserEmail(ctx, userIDStr)
	if err != nil {
		return nil, errors.New("failed to fetch user email: " + err.Error())
	}
	if userEmail != invitation.Email {
		return nil, errors.New("user email does not match invitation")
	}

	// Check if already a member
	var memberCount int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&memberCount)
	if err != nil {
		return nil, errors.New("failed to check membership: " + err.Error())
	}
	if memberCount > 0 {
		return nil, errors.New("user is already a member")
	}

	// Update invitation status
	now := time.Now()
	_, err = tx.Exec(ctx, `
		UPDATE invitations SET status = 'accepted', accepted_at = $1, updated_at = $2 WHERE id = $3
	`, now, now, inviteId)
	if err != nil {
		return nil, errors.New("failed to update invitation: " + err.Error())
	}

	// Create membership
	memberID := uuid.NewString()
	_, err = tx.Exec(ctx, `
		INSERT INTO members (id, organization_id, user_id, role, joined_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
	`, memberID, organizationId, userIDStr, invitation.Role, now, now, now)
	if err != nil {
		return nil, errors.New("failed to create member: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish member.joined event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewMemberJoined(organizationId, correlationID, events.MemberJoinedPayload{
		OrganizationID: organizationId,
		UserID:         userIDStr,
		Role:           invitation.Role,
	}))

	return &dto.AcceptInvitationResponse{Code: 200, Message: "invitation accepted successfully"}, nil
}

// encore:api auth method=POST path=/organizations/:organizationId/invites/:inviteId/decline
func DeclineInvitation(ctx context.Context, organizationId string, inviteId string, req *dto.DeclineInvitationRequest) (*dto.DeclineInvitationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var invitation struct {
		ID     string
		Email  string
		Status string
	}
	err = tx.QueryRow(ctx, `
		SELECT id, email, status FROM invitations WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, inviteId, organizationId).Scan(&invitation.ID, &invitation.Email, &invitation.Status)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invitation not found")
		}
		return nil, errors.New("failed to fetch invitation: " + err.Error())
	}

	if invitation.Status != "pending" {
		return nil, errors.New("invitation is not pending")
	}

	// Get user's email to verify it matches
	userEmail, err := getUserEmail(ctx, userIDStr)
	if err != nil {
		return nil, errors.New("failed to fetch user email: " + err.Error())
	}
	if userEmail != invitation.Email {
		return nil, errors.New("user email does not match invitation")
	}

	now := time.Now()
	_, err = tx.Exec(ctx, `
		UPDATE invitations SET status = 'declined', declined_at = $1, updated_at = $2 WHERE id = $3
	`, now, now, inviteId)
	if err != nil {
		return nil, errors.New("failed to decline invitation: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish invitation.declined event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewInvitationDeclined(organizationId, correlationID, events.InvitationDeclinedPayload{
		OrganizationID: organizationId,
		InvitationID:   inviteId,
		UserID:         userIDStr,
		DeclinedBy:     userIDStr,
	}))

	return &dto.DeclineInvitationResponse{Code: 200, Message: "invitation declined successfully"}, nil
}

// =============================================================================
// MEMBER ENDPOINTS
// =============================================================================

// encore:api auth method=GET path=/organizations/:organizationId/members
func GetMembers(ctx context.Context, organizationId string, req *dto.GetMembersRequest) (*dto.GetMembersResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err = db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE organization_id = $1 AND deleted_at IS NULL
	`, organizationId).Scan(&total)
	if err != nil {
		return nil, err
	}

	rows, err := db.Query(ctx, `
		SELECT m.id, m.organization_id, m.user_id, m.role, m.permissions, m.joined_at, m.created_at, m.updated_at
		FROM members m
		WHERE m.organization_id = $1 AND m.deleted_at IS NULL
		ORDER BY m.joined_at ASC
		LIMIT $2 OFFSET $3
	`, organizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch members: " + err.Error())
	}
	defer rows.Close()

	var members []*entities.Member
	var memberUserIDs []string
	for rows.Next() {
		var member entities.Member
		err := rows.Scan(
			&member.ID, &member.OrganizationID, &member.UserID, &member.Role,
			&member.Permissions, &member.CreatedAt, &member.CreatedAt, &member.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan member: " + err.Error())
		}
		members = append(members, &member)
		memberUserIDs = append(memberUserIDs, member.UserID)
	}

	// Fetch user info from cache for each member
	type userInfo struct{ email, name string }
	userInfoMap := make(map[string]userInfo)
	for _, uid := range memberUserIDs {
		email, name, _ := getUserInfo(ctx, uid)
		if email != "" || name != "" {
			userInfoMap[uid] = userInfo{email, name}
		}
	}

	pagination := pageReq.BuildResponse(total)
	return &dto.GetMembersResponse{
		Code:       200,
		Message:    "members retrieved successfully",
		Members:    members,
		Pagination: pagination,
	}, nil
}

// encore:api auth method=PATCH path=/organizations/:organizationId/members/:memberId
func UpdateMember(ctx context.Context, organizationId string, memberId string, req *dto.UpdateMemberRoleRequest) (*dto.UpdateMemberRoleResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify admin/owner role
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins and owners can update members")
	}

	// Get member info
	var memberUserID, memberRole string
	err = tx.QueryRow(ctx, `
		SELECT user_id, role FROM members WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, memberId, organizationId).Scan(&memberUserID, &memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("member not found")
		}
		return nil, errors.New("failed to fetch member: " + err.Error())
	}

	// Cannot change owner role
	if memberRole == "owner" {
		return nil, errors.New("cannot change owner role")
	}

	oldRole := memberRole

	// Update role
	_, err = tx.Exec(ctx, `
		UPDATE members SET role = $1, updated_at = NOW() WHERE id = $2
	`, req.Role, memberId)
	if err != nil {
		return nil, errors.New("failed to update member role: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish member.updated event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewMemberUpdated(organizationId, correlationID, events.MemberUpdatedPayload{
		OrganizationID: organizationId,
		UserID:         memberUserID,
		OldRole:        oldRole,
		NewRole:        req.Role,
	}))

	return &dto.UpdateMemberRoleResponse{Code: 200, Message: "member updated successfully"}, nil
}

// encore:api auth method=DELETE path=/organizations/:organizationId/members/:memberId
func RemoveMember(ctx context.Context, organizationId string, memberId string) (*dto.DeleteMemberResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify admin/owner role
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins and owners can remove members")
	}

	// Get member info
	var memberUserID, memberRole string
	err = tx.QueryRow(ctx, `
		SELECT user_id, role FROM members WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, memberId, organizationId).Scan(&memberUserID, &memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("member not found")
		}
		return nil, errors.New("failed to fetch member: " + err.Error())
	}

	// Cannot remove owner
	if memberRole == "owner" {
		return nil, errors.New("cannot remove organization owner")
	}

	// Cannot remove yourself
	if memberUserID == userIDStr {
		return nil, errors.New("cannot remove yourself")
	}

	now := time.Now()
	_, err = tx.Exec(ctx, `UPDATE members SET deleted_at = $1 WHERE id = $2`, now, memberId)
	if err != nil {
		return nil, errors.New("failed to remove member: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish member.removed event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewMemberRemoved(organizationId, correlationID, events.MemberRemovedPayload{
		OrganizationID: organizationId,
		UserID:         memberUserID,
		RemovedBy:      userIDStr,
	}))

	return &dto.DeleteMemberResponse{Code: 200, Message: "member removed successfully"}, nil
}

// =============================================================================
// FEATURE FLAGS ENDPOINT
// =============================================================================

// encore:api auth method=GET path=/organizations/:organizationId/feature-flags
func GetFeatureFlags(ctx context.Context, organizationId string) (*dto.GetFeatureFlagsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	rows, err := db.Query(ctx, `
		SELECT ff.id, ff.flag_key, ff.name, ff.description, ff.is_enabled, ff.rollout_percentage,
		       COALESCE(off.is_enabled, ff.is_enabled) as effective_enabled,
		       COALESCE(off.config_override, ff.config) as effective_config
		FROM feature_flags ff
		LEFT JOIN organization_feature_flags off ON ff.id = off.feature_flag_id AND off.organization_id = $1 AND off.deleted_at IS NULL
		WHERE ff.deleted_at IS NULL
		ORDER BY ff.name ASC
	`, organizationId)
	if err != nil {
		return nil, errors.New("failed to fetch feature flags: " + err.Error())
	}
	defer rows.Close()

	var flags []*dto.FeatureFlagItem
	for rows.Next() {
		var flag dto.FeatureFlagItem
		err := rows.Scan(
			&flag.ID, &flag.FlagKey, &flag.Name, &flag.Description,
			&flag.IsEnabled, &flag.RolloutPercentage, &flag.EffectiveEnabled, &flag.EffectiveConfig,
		)
		if err != nil {
			return nil, errors.New("failed to scan feature flag: " + err.Error())
		}
		flags = append(flags, &flag)
	}

	return &dto.GetFeatureFlagsResponse{
		Code:         200,
		Message:      "feature flags retrieved successfully",
		FeatureFlags: flags,
	}, nil
}

// =============================================================================
// ACTIVE ORGANIZATION ENDPOINT
// =============================================================================

// encore:api auth method=POST path=/organizations/:organizationId/switch
func SwitchOrganization(ctx context.Context, organizationId string) (*dto.SwitchOrganizationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	// Publish SwitchActiveOrganization event to UserEventTopic
	// Authentication service will get current active org from its own session table,
	// update it, and include previous value in the event for audit trail
	correlationID := uuid.New().String()
	event := events.NewSwitchActiveOrganization(organizationId, correlationID, events.SwitchActiveOrganizationPayload{
		UserID:         userIDStr,
		OrganizationID: organizationId,
		PreviousOrgID:  "", // Auth service will populate this from current session
		SessionID:      "",
	})
	_, err = topics.UserEventTopic.Publish(ctx, event)
	if err != nil {
		rlog.Error("failed to publish active_org_changed event", "error", err)
		// Don't fail the request - log and continue
	}

	return &dto.SwitchOrganizationResponse{
		Code:           200,
		Message:        "active organization set successfully",
		OrganizationID: organizationId,
	}, nil
}

// =============================================================================
// AUDIT LOGS ENDPOINT
// =============================================================================

// encore:api auth method=GET path=/organizations/:organizationId/audit-logs
func GetAuditLogs(ctx context.Context, organizationId string, req *dto.GetAuditLogsRequest) (*dto.GetAuditLogsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify admin/owner role
	var role string
	err := db.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins and owners can view audit logs")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err = db.QueryRow(ctx, `
		SELECT COUNT(*) FROM audit_logs WHERE organization_id = $1
	`, organizationId).Scan(&total)
	if err != nil {
		return nil, err
	}

	rows, err := db.Query(ctx, `
		SELECT id, organization_id, user_id, action, entity_type, entity_id,
		       old_data, new_data, changes, ip_address, user_agent, created_at
		FROM audit_logs
		WHERE organization_id = $1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3
	`, organizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch audit logs: " + err.Error())
	}
	defer rows.Close()

	var logs []*dto.AuditLogItem
	for rows.Next() {
		var log dto.AuditLogItem
		err := rows.Scan(
			&log.ID, &log.OrganizationID, &log.UserID, &log.Action,
			&log.EntityType, &log.EntityID, &log.OldData, &log.NewData,
			&log.Changes, &log.IPAddress, &log.UserAgent, &log.CreatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan audit log: " + err.Error())
		}
		logs = append(logs, &log)
	}

	pagination := pageReq.BuildResponse(total)
	return &dto.GetAuditLogsResponse{
		Code:       200,
		Message:    "audit logs retrieved successfully",
		AuditLogs:  logs,
		Pagination: pagination,
	}, nil
}

// =============================================================================
// INVITATIONS - CANCEL
// =============================================================================

// encore:api auth method=DELETE path=/organizations/:organizationId/invites/:inviteId
func CancelInvitation(ctx context.Context, organizationId string, inviteId string) (*dto.CancelInvitationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Check permission (only inviter or admin can cancel)
	var inviterID string
	err := db.QueryRow(ctx, `
		SELECT inviter_id FROM invitations
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`, inviteId, organizationId).Scan(&inviterID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invitation not found")
		}
		return nil, errors.New("failed to fetch invitation: " + err.Error())
	}

	if inviterID != userIDStr {
		// Check if user is admin
		var count int
		db.QueryRow(ctx, `
			SELECT COUNT(*) FROM members
			WHERE organization_id = $1 AND user_id = $2 AND role IN ('owner', 'admin') AND deleted_at IS NULL`,
			organizationId, userIDStr).Scan(&count)
		if count == 0 {
			return nil, errors.New("unauthorized to cancel this invitation")
		}
	}

	_, err = db.Exec(ctx, `
		UPDATE invitations
		SET status = 'cancelled', updated_at = NOW(), deleted_at = NOW()
		WHERE id = $1`, inviteId)
	if err != nil {
		return nil, errors.New("failed to cancel invitation: " + err.Error())
	}

	return &dto.CancelInvitationResponse{
		Code:    200,
		Message: "invitation cancelled successfully",
	}, nil
}

// =============================================================================
// ORGANIZATION FEATURE FLAGS
// =============================================================================

// encore:api auth method=POST path=/organizations/:organizationId/feature-flags/enable
func EnableFeatureFlag(ctx context.Context, organizationId string, req *dto.EnableFeatureFlagRequest) (*dto.EnableFeatureFlagResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Check admin permission
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members
		WHERE organization_id = $1 AND user_id = $2 AND role IN ('owner', 'admin') AND deleted_at IS NULL`,
		organizationId, userIDStr).Scan(&count)
	if err != nil || count == 0 {
		return nil, errors.New("unauthorized")
	}

	// Get feature flag ID
	var flagID string
	err = db.QueryRow(ctx, `
		SELECT id FROM feature_flags WHERE flag_key = $1 AND deleted_at IS NULL`, req.FlagKey).Scan(&flagID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("feature flag not found")
		}
		return nil, errors.New("failed to fetch feature flag: " + err.Error())
	}

	// Enable for org (upsert)
	_, err = db.Exec(ctx, `
		INSERT INTO organization_feature_flags (id, organization_id, feature_flag_id, is_enabled)
		VALUES ($1, $2, $3, TRUE)
		ON CONFLICT (organization_id, feature_flag_id) DO UPDATE SET is_enabled = TRUE, deleted_at = NULL`,
		uuid.NewString(), organizationId, flagID)
	if err != nil {
		return nil, errors.New("failed to enable feature flag: " + err.Error())
	}

	return &dto.EnableFeatureFlagResponse{
		Code:    200,
		Message: "feature flag enabled successfully",
	}, nil
}

// encore:api auth method=DELETE path=/organizations/:organizationId/feature-flags/:flagId
func DisableFeatureFlag(ctx context.Context, organizationId string, flagId string) (*dto.DisableFeatureFlagResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Check admin permission
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members
		WHERE organization_id = $1 AND user_id = $2 AND role IN ('owner', 'admin') AND deleted_at IS NULL`,
		organizationId, userIDStr).Scan(&count)
	if err != nil || count == 0 {
		return nil, errors.New("unauthorized")
	}

	_, err = db.Exec(ctx, `
		UPDATE organization_feature_flags
		SET is_enabled = FALSE, deleted_at = NOW()
		WHERE organization_id = $1 AND feature_flag_id = $2`, organizationId, flagId)
	if err != nil {
		return nil, errors.New("failed to disable feature flag: " + err.Error())
	}

	return &dto.DisableFeatureFlagResponse{
		Code:    200,
		Message: "feature flag disabled successfully",
	}, nil
}

// =============================================================================
// API KEYS
// =============================================================================

// encore:api auth method=GET path=/organizations/:organizationId/api-keys
func GetAPIKeys(ctx context.Context, organizationId string) (*dto.GetAPIKeysResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Check membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members
		WHERE organization_id = $1 AND user_id = $2 AND deleted_at IS NULL`, organizationId, userIDStr).Scan(&count)
	if err != nil || count == 0 {
		return nil, errors.New("not a member of this organization")
	}

	rows, err := db.Query(ctx, `
		SELECT id, name, prefix, permissions, last_used_at, expires_at, created_at
		FROM api_keys
		WHERE organization_id = $1 AND is_active = TRUE AND deleted_at IS NULL
		ORDER BY created_at DESC`, organizationId)
	if err != nil {
		return nil, errors.New("failed to fetch API keys: " + err.Error())
	}
	defer rows.Close()

	var apiKeys []*dto.APIKeyItem
	for rows.Next() {
		var key dto.APIKeyItem
		if err := rows.Scan(&key.ID, &key.Name, &key.Prefix, &key.Permissions, &key.LastUsedAt, &key.ExpiresAt, &key.CreatedAt); err != nil {
			return nil, errors.New("failed to scan API key: " + err.Error())
		}
		apiKeys = append(apiKeys, &key)
	}

	return &dto.GetAPIKeysResponse{
		Code:    200,
		Message: "API keys retrieved successfully",
		APIKeys: apiKeys,
	}, nil
}

// encore:api auth method=POST path=/organizations/:organizationId/api-keys
func CreateAPIKey(ctx context.Context, organizationId string, req *dto.CreateAPIKeyRequest) (*dto.CreateAPIKeyResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Check permission (manager+)
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members
		WHERE organization_id = $1 AND user_id = $2 AND role IN ('owner', 'admin', 'manager') AND deleted_at IS NULL`,
		organizationId, userIDStr).Scan(&count)
	if err != nil || count == 0 {
		return nil, errors.New("unauthorized")
	}

	// Generate key
	rawKey := "sk_live_" + shared.GenerateHashToken(uuid.NewString() + time.Now().Format(time.RFC3339Nano))[:32]
	keyHash := shared.GenerateHashToken(rawKey)
	prefix := rawKey[:12]

	permissions := req.Permissions
	if len(permissions) == 0 {
		permissions = []string{"read"}
	}

	var expiresAt *time.Time
	if req.ExpiresAt != nil {
		parsed, _ := time.Parse(time.RFC3339, *req.ExpiresAt)
		expiresAt = &parsed
	}

	apiKeyID := uuid.NewString()
	_, err = db.Exec(ctx, `
		INSERT INTO api_keys (id, organization_id, name, key_hash, prefix, permissions, expires_at, is_active, created_by, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8, NOW(), NOW())`,
		apiKeyID, organizationId, req.Name, keyHash, prefix, permissions, expiresAt, userIDStr)
	if err != nil {
		return nil, errors.New("failed to create API key: " + err.Error())
	}

	return &dto.CreateAPIKeyResponse{
		Code:    200,
		Message: "API key created successfully",
		Key:     rawKey,
		Name:    req.Name,
		Prefix:  prefix,
	}, nil
}

// encore:api auth method=DELETE path=/organizations/:organizationId/api-keys/:keyId
func RevokeAPIKey(ctx context.Context, organizationId string, keyId string) (*dto.RevokeAPIKeyResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Check permission
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members
		WHERE organization_id = $1 AND user_id = $2 AND role IN ('owner', 'admin', 'manager') AND deleted_at IS NULL`,
		organizationId, userIDStr).Scan(&count)
	if err != nil || count == 0 {
		return nil, errors.New("unauthorized")
	}

	result, err := db.Exec(ctx, `
		UPDATE api_keys SET is_active = FALSE, updated_at = NOW()
		WHERE id = $1 AND organization_id = $2`, keyId, organizationId)
	if err != nil {
		return nil, errors.New("failed to revoke API key: " + err.Error())
	}

	if result.RowsAffected() == 0 {
		return nil, errors.New("API key not found")
	}

	return &dto.RevokeAPIKeyResponse{
		Code:    200,
		Message: "API key revoked successfully",
	}, nil
}

// =============================================================================
// WEBHOOKS
// =============================================================================

// encore:api auth method=GET path=/organizations/:organizationId/webhooks
func GetWebhooks(ctx context.Context, organizationId string) (*dto.GetWebhooksResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	rows, err := db.Query(ctx, `
		SELECT id, url, event_types, secret_hash, description, is_active, retry_count,
		       last_triggered_at, success_count, failure_count, metadata, created_at, updated_at, deleted_at
		FROM webhooks
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC`, organizationId)
	if err != nil {
		return nil, errors.New("failed to fetch webhooks: " + err.Error())
	}
	defer rows.Close()

	var webhooks []*entities.Webhook
	for rows.Next() {
		var wh entities.Webhook
		if err := rows.Scan(&wh.ID, &wh.URL, &wh.EventTypes, &wh.SecretHash, &wh.Description, &wh.IsActive,
			&wh.RetryCount, &wh.LastTriggeredAt, &wh.SuccessCount, &wh.FailureCount, &wh.Metadata,
			&wh.CreatedAt, &wh.UpdatedAt, &wh.DeletedAt); err != nil {
			return nil, errors.New("failed to scan webhook: " + err.Error())
		}
		webhooks = append(webhooks, &wh)
	}

	return &dto.GetWebhooksResponse{
		Code:     200,
		Message:  "webhooks retrieved successfully",
		Webhooks: webhooks,
	}, nil
}

// encore:api auth method=POST path=/organizations/:organizationId/webhooks
func CreateWebhook(ctx context.Context, organizationId string, req *dto.CreateWebhookRequest) (*dto.CreateWebhookResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Check admin permission
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members
		WHERE organization_id = $1 AND user_id = $2 AND role IN ('owner', 'admin') AND deleted_at IS NULL`,
		organizationId, userIDStr).Scan(&count)
	if err != nil || count == 0 {
		return nil, errors.New("unauthorized")
	}

	// Generate secret
	secret := uuid.NewString() + uuid.NewString()
	secretHash := shared.GenerateHashToken(secret)

	webhookID := uuid.NewString()
	_, err = db.Exec(ctx, `
		INSERT INTO webhooks (id, organization_id, url, event_types, secret_hash, description, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, TRUE, NOW(), NOW())`,
		webhookID, organizationId, req.Url, req.EventTypes, secretHash, req.Description)
	if err != nil {
		return nil, errors.New("failed to create webhook: " + err.Error())
	}

	return &dto.CreateWebhookResponse{
		Code:    200,
		Message: "webhook created successfully",
		Secret:  secret,
	}, nil
}

// encore:api auth method=GET path=/organizations/:organizationId/webhooks/:webhookId
func GetWebhook(ctx context.Context, organizationId string, webhookId string) (*dto.GetWebhookResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var wh entities.Webhook
	err := db.QueryRow(ctx, `
		SELECT id, url, event_types, secret_hash, description, is_active, retry_count,
		       last_triggered_at, success_count, failure_count, metadata, created_at, updated_at, deleted_at
		FROM webhooks
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`, webhookId, organizationId).Scan(
		&wh.ID, &wh.URL, &wh.EventTypes, &wh.SecretHash, &wh.Description, &wh.IsActive, &wh.RetryCount,
		&wh.LastTriggeredAt, &wh.SuccessCount, &wh.FailureCount, &wh.Metadata,
		&wh.CreatedAt, &wh.UpdatedAt, &wh.DeletedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("webhook not found")
		}
		return nil, errors.New("failed to fetch webhook: " + err.Error())
	}

	return &dto.GetWebhookResponse{
		Code:    200,
		Message: "webhook retrieved successfully",
		Webhook: &wh,
	}, nil
}

// encore:api auth method=PATCH path=/organizations/:organizationId/webhooks/:webhookId
func UpdateWebhook(ctx context.Context, organizationId string, webhookId string, req *dto.UpdateWebhookRequest) (*dto.UpdateWebhookResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Check admin permission
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members
		WHERE organization_id = $1 AND user_id = $2 AND role IN ('owner', 'admin') AND deleted_at IS NULL`,
		organizationId, userIDStr).Scan(&count)
	if err != nil || count == 0 {
		return nil, errors.New("unauthorized")
	}

	// Build dynamic update
	updates := []string{}
	args := []any{}
	argIdx := 1

	if req.Url != nil && *req.Url != "" {
		updates = append(updates, fmt.Sprintf("url = $%d", argIdx))
		args = append(args, *req.Url)
		argIdx++
	}
	if req.EventTypes != nil {
		updates = append(updates, fmt.Sprintf("event_types = $%d", argIdx))
		args = append(args, req.EventTypes)
		argIdx++
	}
	if req.Description != nil {
		updates = append(updates, fmt.Sprintf("description = $%d", argIdx))
		args = append(args, *req.Description)
		argIdx++
	}
	if req.IsActive != nil {
		updates = append(updates, fmt.Sprintf("is_active = $%d", argIdx))
		args = append(args, *req.IsActive)
		argIdx++
	}
	if req.RetryCount != nil {
		updates = append(updates, fmt.Sprintf("retry_count = $%d", argIdx))
		args = append(args, *req.RetryCount)
		argIdx++
	}

	if len(updates) == 0 {
		return nil, errors.New("no updates provided")
	}

	updates = append(updates, "updated_at = NOW()")
	args = append(args, webhookId, organizationId)

	query := fmt.Sprintf("UPDATE webhooks SET %s WHERE id = $%d AND organization_id = $%d",
		strings.Join(updates, ", "), argIdx, argIdx+1)

	_, err = db.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update webhook: " + err.Error())
	}

	return &dto.UpdateWebhookResponse{
		Code:    200,
		Message: "webhook updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/organizations/:organizationId/webhooks/:webhookId
func DeleteWebhook(ctx context.Context, organizationId string, webhookId string) (*dto.DeleteWebhookResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Check admin permission
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members
		WHERE organization_id = $1 AND user_id = $2 AND role IN ('owner', 'admin') AND deleted_at IS NULL`,
		organizationId, userIDStr).Scan(&count)
	if err != nil || count == 0 {
		return nil, errors.New("unauthorized")
	}

	_, err = db.Exec(ctx, `
		UPDATE webhooks SET deleted_at = NOW(), updated_at = NOW()
		WHERE id = $1 AND organization_id = $2`, webhookId, organizationId)
	if err != nil {
		return nil, errors.New("failed to delete webhook: " + err.Error())
	}

	return &dto.DeleteWebhookResponse{
		Code:    200,
		Message: "webhook deleted successfully",
	}, nil
}

// =============================================================================
// WEBHOOK DELIVERIES
// =============================================================================

// encore:api auth method=GET path=/organizations/:organizationId/webhooks/:webhookId/deliveries
func GetWebhookDeliveries(ctx context.Context, organizationId, webhookId string, req *dto.GetWebhookDeliveriesRequest) (*dto.GetWebhookDeliveriesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Check membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members
		WHERE organization_id = $1 AND user_id = $2 AND deleted_at IS NULL`, organizationId, userIDStr).Scan(&count)
	if err != nil || count == 0 {
		return nil, errors.New("not a member of this organization")
	}

	// Check webhook exists
	var whExists bool
	db.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM webhooks WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		webhookId, organizationId).Scan(&whExists)
	if !whExists {
		return nil, errors.New("webhook not found")
	}

	req.Normalize()
	offset := req.Offset()
	limit := req.Limit

	rows, err := db.Query(ctx, fmt.Sprintf(`
		SELECT id, event_type, payload, response_code, attempts, status, delivered_at, next_retry_at, created_at
		FROM webhook_deliveries
		WHERE webhook_id = $1
		ORDER BY created_at DESC
		LIMIT %d OFFSET %d`, limit, offset), webhookId)
	if err != nil {
		return nil, errors.New("failed to fetch deliveries: " + err.Error())
	}
	defer rows.Close()

	var deliveries []*dto.WebhookDeliveryItem
	for rows.Next() {
		var d dto.WebhookDeliveryItem
		var payload []byte
		if err := rows.Scan(&d.ID, &d.EventType, &payload, &d.ResponseCode, &d.Attempts, &d.Status, &d.DeliveredAt, &d.NextRetryAt, &d.CreatedAt); err != nil {
			return nil, errors.New("failed to scan delivery: " + err.Error())
		}
		json.Unmarshal(payload, &d.Payload)
		deliveries = append(deliveries, &d)
	}

	// Get total count
	var total int
	db.QueryRow(ctx, `SELECT COUNT(*) FROM webhook_deliveries WHERE webhook_id = $1`, webhookId).Scan(&total)

	pageReq := shared.PageRequest{Page: req.Page, Limit: limit}
	pagination := pageReq.BuildResponse(total)

	return &dto.GetWebhookDeliveriesResponse{
		Code:       200,
		Message:    "webhook deliveries retrieved successfully",
		Deliveries: deliveries,
		Pagination: pagination,
	}, nil
}
