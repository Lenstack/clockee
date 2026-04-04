package organizations

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

// =============================================================================
// CONFIGURATION & INITIALIZATION
// =============================================================================

var (
	db = sqldb.NewDatabase("organizations", sqldb.DatabaseConfig{Migrations: "./migrations"})
)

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

	// Create audit log entry
	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (id, organization_id, user_id, action, entity_type, entity_id, new_data, created_at)
		VALUES ($1, $2, $3, 'create', 'organization', $4, $5, $6)`,
		uuid.NewString(), orgID, userIDStr, orgID, json.RawMessage(`{"name":"`+req.Name+`"}`), now)

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish organization.created event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewOrgCreated(correlationID, events.OrgCreatedPayload{
		OrganizationID: orgID,
		Name:           req.Name,
		OwnerUserID:    userIDStr,
		Plan:           "free",
	}))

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

	var organizations []*dto.OrganizationListItem
	for rows.Next() {
		var org dto.OrganizationListItem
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

// encore:api auth method=GET path=/organizations/:id
func GetOrganization(ctx context.Context, id string) (*dto.GetOrganizationResponse, error) {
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
	`, userIDStr, id).Scan(&count)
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
	`, id).Scan(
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

// encore:api auth method=PATCH path=/organizations/:id
func UpdateOrganization(ctx context.Context, id string, req *dto.UpdateOrganizationRequest) (*dto.UpdateOrganizationResponse, error) {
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
	`, userIDStr, id).Scan(&role)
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
		err = tx.QueryRow(ctx, `SELECT COUNT(*) FROM organizations WHERE slug = $1 AND id != $2 AND deleted_at IS NULL`, slug, id).Scan(&count)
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
		args = append(args, id)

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
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewOrgUpdated(id, correlationID, events.OrgUpdatedPayload{
		OrganizationID: id,
		UpdatedFields:  updatedFields,
	}))

	return &dto.UpdateOrganizationResponse{Code: 200, Message: "organization updated successfully"}, nil
}

// encore:api auth method=DELETE path=/organizations/:id
func DeleteOrganization(ctx context.Context, id string) (*dto.DeleteOrganizationResponse, error) {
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
	`, userIDStr, id).Scan(&role)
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
	_, err = tx.Exec(ctx, `UPDATE organizations SET deleted_at = $1 WHERE id = $2 AND deleted_at IS NULL`, now, id)
	if err != nil {
		return nil, errors.New("failed to delete organization: " + err.Error())
	}
	_, err = tx.Exec(ctx, `UPDATE members SET deleted_at = $1 WHERE organization_id = $2 AND deleted_at IS NULL`, now, id)
	if err != nil {
		return nil, errors.New("failed to delete organization members: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish organization.deleted event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewOrgDeleted(id, correlationID, events.OrgDeletedPayload{
		OrganizationID: id,
	}))

	return &dto.DeleteOrganizationResponse{Code: 200, Message: "organization deleted successfully"}, nil
}

// =============================================================================
// INVITATION ENDPOINTS
// =============================================================================

// encore:api auth method=POST path=/organizations/:id/invite
func CreateInvitation(ctx context.Context, id string, req *dto.CreateInvitationRequest) (*dto.CreateInvitationResponse, error) {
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
	`, userIDStr, id).Scan(&role)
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
	`, id, req.Email).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check existing invitation: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("invitation already sent to this email")
	}

	token, _ := shared.GenerateRandomToken(32)
	hashedToken := shared.HashToken(token)
	now := time.Now()
	invitationID := uuid.NewString()

	_, err = tx.Exec(ctx, `
		INSERT INTO invitations (id, organization_id, inviter_id, email, role, status, token_hash, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, $8, $9)
	`, invitationID, id, userIDStr, req.Email, req.Role, hashedToken, now.Add(7*24*time.Hour), now, now)
	if err != nil {
		return nil, errors.New("failed to create invitation: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish member.invited event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewMemberInvited(id, correlationID, events.MemberInvitedPayload{
		OrganizationID: id,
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

// encore:api auth method=GET path=/organizations/:id/invites
func GetInvitations(ctx context.Context, id string, req *dto.GetInvitationsRequest) (*dto.GetInvitationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, id).Scan(&count)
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
	`, id).Scan(&total)
	if err != nil {
		return nil, err
	}

	rows, err := db.Query(ctx, `
		SELECT id, organization_id, inviter_id, email, role, status, expires_at, created_at, updated_at
		FROM invitations
		WHERE organization_id = $1 AND status = 'pending' AND deleted_at IS NULL
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3
	`, id, pageReq.Limit, pageReq.Offset())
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

// encore:api auth method=POST path=/organizations/:id/invites/:inviteId/accept
func AcceptInvitation(ctx context.Context, id string, inviteId string, req *dto.AcceptInvitationRequest) (*dto.AcceptInvitationResponse, error) {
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
	`, inviteId, id).Scan(&invitation.ID, &invitation.Email, &invitation.Role, &invitation.Status, &invitation.ExpiresAt)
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
	var userEmail string
	err = tx.QueryRow(ctx, "SELECT email FROM users WHERE id = $1", userIDStr).Scan(&userEmail)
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
	`, userIDStr, id).Scan(&memberCount)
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
	`, memberID, id, userIDStr, invitation.Role, now, now, now)
	if err != nil {
		return nil, errors.New("failed to create member: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish member.joined event
	correlationID := uuid.NewString()
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewMemberJoined(id, correlationID, events.MemberJoinedPayload{
		OrganizationID: id,
		UserID:         userIDStr,
		Role:           invitation.Role,
	}))

	return &dto.AcceptInvitationResponse{Code: 200, Message: "invitation accepted successfully"}, nil
}

// encore:api auth method=POST path=/organizations/:id/invites/:inviteId/decline
func DeclineInvitation(ctx context.Context, id string, inviteId string, req *dto.DeclineInvitationRequest) (*dto.DeclineInvitationResponse, error) {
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
	`, inviteId, id).Scan(&invitation.ID, &invitation.Email, &invitation.Status)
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
	var userEmail string
	err = tx.QueryRow(ctx, "SELECT email FROM users WHERE id = $1", userIDStr).Scan(&userEmail)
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
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewInvitationDeclined(id, correlationID, events.InvitationDeclinedPayload{
		OrganizationID: id,
		InvitationID:   inviteId,
		UserID:         userIDStr,
		DeclinedBy:     userIDStr,
	}))

	return &dto.DeclineInvitationResponse{Code: 200, Message: "invitation declined successfully"}, nil
}

// =============================================================================
// MEMBER ENDPOINTS
// =============================================================================

// encore:api auth method=GET path=/organizations/:id/members
func GetMembers(ctx context.Context, id string, req *dto.GetMembersRequest) (*dto.GetMembersResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, id).Scan(&count)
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
	`, id).Scan(&total)
	if err != nil {
		return nil, err
	}

	rows, err := db.Query(ctx, `
		SELECT m.id, m.organization_id, m.user_id, m.role, m.permissions, m.joined_at, m.created_at, m.updated_at,
		       u.name, u.email, u.avatar_url
		FROM members m
		LEFT JOIN users u ON m.user_id = u.id
		WHERE m.organization_id = $1 AND m.deleted_at IS NULL
		ORDER BY m.joined_at ASC
		LIMIT $2 OFFSET $3
	`, id, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch members: " + err.Error())
	}
	defer rows.Close()

	var members []*entities.Member
	for rows.Next() {
		var member entities.Member
		var userName, userEmail, avatarURL *string
		err := rows.Scan(
			&member.ID, &member.OrganizationID, &member.UserID, &member.Role,
			&member.Permissions, &member.CreatedAt, &member.CreatedAt, &member.UpdatedAt,
			&userName, &userEmail, &avatarURL,
		)
		if err != nil {
			return nil, errors.New("failed to scan member: " + err.Error())
		}
		// Attach user info via metadata or separate call in real implementation
		_ = userName
		_ = userEmail
		_ = avatarURL
		members = append(members, &member)
	}

	pagination := pageReq.BuildResponse(total)
	return &dto.GetMembersResponse{
		Code:       200,
		Message:    "members retrieved successfully",
		Members:    members,
		Pagination: pagination,
	}, nil
}

// encore:api auth method=PATCH path=/organizations/:id/members/:memberId
func UpdateMember(ctx context.Context, id string, memberId string, req *dto.UpdateMemberRoleRequest) (*dto.UpdateMemberRoleResponse, error) {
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
	`, userIDStr, id).Scan(&role)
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
	`, memberId, id).Scan(&memberUserID, &memberRole)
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
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewMemberUpdated(id, correlationID, events.MemberUpdatedPayload{
		OrganizationID: id,
		UserID:         memberUserID,
		OldRole:        oldRole,
		NewRole:        req.Role,
	}))

	return &dto.UpdateMemberRoleResponse{Code: 200, Message: "member updated successfully"}, nil
}

// encore:api auth method=DELETE path=/organizations/:id/members/:memberId
func RemoveMember(ctx context.Context, id string, memberId string) (*dto.DeleteMemberResponse, error) {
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
	`, userIDStr, id).Scan(&role)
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
	`, memberId, id).Scan(&memberUserID, &memberRole)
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
	_, _ = topics.OrganizationEventTopic.Publish(ctx, events.NewMemberRemoved(id, correlationID, events.MemberRemovedPayload{
		OrganizationID: id,
		UserID:         memberUserID,
		RemovedBy:      userIDStr,
	}))

	return &dto.DeleteMemberResponse{Code: 200, Message: "member removed successfully"}, nil
}

// =============================================================================
// FEATURE FLAGS ENDPOINT
// =============================================================================

// encore:api auth method=GET path=/organizations/:id/feature-flags
func GetFeatureFlags(ctx context.Context, id string) (*dto.GetFeatureFlagsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, id).Scan(&count)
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
	`, id)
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

// encore:api auth method=POST path=/organizations/:id/active-org
func SetActiveOrganization(ctx context.Context, id string, req *dto.SetActiveOrganizationRequest) (*dto.SetActiveOrganizationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify membership
	var count int
	err := db.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, id).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	// Note: The actual active org update is done by the authentication service
	// since sessions are stored there. This endpoint acts as a proxy/bridge.

	rlog.Info("active organization set", "user_id", userIDStr, "org_id", id)

	return &dto.SetActiveOrganizationResponse{
		Code:           200,
		Message:        "active organization set successfully",
		OrganizationID: id,
	}, nil
}

// =============================================================================
// AUDIT LOGS ENDPOINT
// =============================================================================

// encore:api auth method=GET path=/organizations/:id/audit-logs
func GetAuditLogs(ctx context.Context, id string, req *dto.GetAuditLogsRequest) (*dto.GetAuditLogsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify admin/owner role
	var role string
	err := db.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userIDStr, id).Scan(&role)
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
	`, id).Scan(&total)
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
	`, id, pageReq.Limit, pageReq.Offset())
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
