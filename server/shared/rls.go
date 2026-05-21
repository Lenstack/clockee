package shared

import (
	"context"
	"fmt"
	"strings"

	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/storage/sqldb"
)

// RLSContext holds the session-level information needed to enforce
// Row-Level Security policies across all microservices.
type RLSContext struct {
	UserID        string
	UserRole      string   // "admin", "super_admin", "service", or member role
	UserOrgIDs    []string // list of organization UUIDs the user belongs to
}

// SetRLSSession sets the app.current_user_* session variables on the given
// database (or transaction) using SET LOCAL. This MUST be called inside an
// active transaction — SET LOCAL only affects the current transaction.
//
// Usage:
//
//	tx, err := db.Begin(ctx)
//	if err != nil { ... }
//	defer tx.Rollback()
//
//	if err := shared.SetRLSSession(ctx, tx, rlsCtx); err != nil {
//	    return nil, err
//	}
//
//	// ... queries here will have RLS enforced ...
//	return tx.Commit()
func SetRLSSession(ctx context.Context, tx *sqldb.Tx, rls RLSContext) error {
	// Always set user_id (empty or not) so RLS functions never see stale values.
	if _, err := tx.Exec(ctx, fmt.Sprintf("SET LOCAL app.current_user_id = %L", rls.UserID)); err != nil {
		return fmt.Errorf("failed to set app.current_user_id: %w", err)
	}

	// Set role (default to "member" — RLS is_privileged() treats empty as non-privileged).
	role := rls.UserRole
	if role == "" {
		role = "member"
	}
	if _, err := tx.Exec(ctx, fmt.Sprintf("SET LOCAL app.current_user_role = %L", role)); err != nil {
		return fmt.Errorf("failed to set app.current_user_role: %w", err)
	}

	// Set org IDs as comma-separated list.
	orgIDsStr := strings.Join(rls.UserOrgIDs, ",")
	if _, err := tx.Exec(ctx, fmt.Sprintf("SET LOCAL app.current_user_org_ids = %L", orgIDsStr)); err != nil {
		return fmt.Errorf("failed to set app.current_user_org_ids: %w", err)
	}

	return nil
}

// NewRLSContext creates an RLSContext for a regular authenticated user.
// The userRole is typically "member", "admin", etc. from the org membership.
func NewRLSContext(userID string, userRole string, orgIDs []string) RLSContext {
	return RLSContext{
		UserID:     userID,
		UserRole:   userRole,
		UserOrgIDs: orgIDs,
	}
}

// NewServiceRLSContext creates an RLSContext for service-to-service calls
// (e.g., pub/sub handlers, background workers, webhooks).
// Service roles bypass org-scoped RLS via is_privileged() returning true.
func NewServiceRLSContext() RLSContext {
	return RLSContext{
		UserID:     "",
		UserRole:   "service",
		UserOrgIDs: nil,
	}
}

// BeginTxWithRLS is a convenience wrapper that begins a transaction and
// immediately sets the RLS session context on it.
func BeginTxWithRLS(ctx context.Context, db *sqldb.Database, rls RLSContext) (*sqldb.Tx, error) {
	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to begin transaction: %w", err)
	}

	if err := SetRLSSession(ctx, tx, rls); err != nil {
		tx.Rollback()
		return nil, err
	}

	return tx, nil
}

// BeginTxForOrg is a convenience wrapper that starts a transaction with RLS
// context for a regular authenticated user within a specific organization.
// It extracts the user ID from auth context — use this in public/private auth
// endpoints where auth.UserID() is guaranteed to be set.
//
// Example:
//
//	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
//	if err != nil { ... }
//	defer tx.Rollback()
func BeginTxForOrg(ctx context.Context, orgID string, db *sqldb.Database) (*sqldb.Tx, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "not authenticated"}
	}

	rlsCtx := NewRLSContext(string(userID), "member", []string{orgID})
	tx, err := BeginTxWithRLS(ctx, db, rlsCtx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin RLS transaction: %v", err)}
	}

	return tx, nil
}
