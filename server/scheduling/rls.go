package scheduling

import (
	"context"
	"fmt"

	"encore.app/server/shared"
	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/storage/sqldb"
)

// rlsForOrg builds an RLSContext from the authenticated user and a single
// organization ID, defaulting the role to "member". Endpoints that operate
// within a known org (e.g. locations, services) call this before any DB work.
func rlsForOrg(orgID string) (shared.RLSContext, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return shared.RLSContext{}, &errs.Error{Code: errs.Unauthenticated, Message: "not authenticated"}
	}
	return shared.NewRLSContext(string(userID), "member", []string{orgID}), nil
}

func beginRLSTx(ctx context.Context, orgID string) (*sqldb.Tx, error) {
	rls, err := rlsForOrg(orgID)
	if err != nil {
		return nil, err
	}
	tx, err := shared.BeginTxWithRLS(ctx, databaseManager, rls)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	return tx, nil
}
