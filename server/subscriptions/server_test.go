package subscriptions

import (
	"context"
	"testing"

	"encore.app/server/shared/dto"

	"github.com/stretchr/testify/require"
)

func TestGetPlans(t *testing.T) {
	t.Skip("Requires mocking of database, auth, and cache - implement when ready")
	ctx := context.Background()
	_, err := GetPlans(ctx)
	require.NoError(t, err)
}

func TestGetPlan(t *testing.T) {
	t.Skip("Requires mocking of database, auth - implement when ready")
	ctx := context.Background()
	_, err := GetPlan(ctx, "test-plan-id")
	require.NoError(t, err)
}

func TestCreatePlan(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation, and cache - implement when ready")
	ctx := context.Background()
	req := &dto.CreatePlanRequest{}
	_, err := CreatePlan(ctx, req)
	require.NoError(t, err)
}

func TestUpdatePlan(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation - implement when ready")
	ctx := context.Background()
	req := &dto.UpdatePlanRequest{}
	_, err := UpdatePlan(ctx, "test-plan-id", req)
	require.NoError(t, err)
}

func TestDeletePlan(t *testing.T) {
	t.Skip("Requires mocking of database, auth - implement when ready")
	ctx := context.Background()
	_, err := DeletePlan(ctx, "test-plan-id")
	require.NoError(t, err)
}

func TestCreatePlanFeature(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation - implement when ready")
	ctx := context.Background()
	req := &dto.CreatePlanFeatureRequest{}
	_, err := CreatePlanFeature(ctx, "test-plan-id", req)
	require.NoError(t, err)
}

func TestUpdatePlanFeature(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation - implement when ready")
	ctx := context.Background()
	req := &dto.UpdatePlanFeatureRequest{}
	_, err := UpdatePlanFeature(ctx, "test-plan-id", "test-feature", req)
	require.NoError(t, err)
}

func TestDeletePlanFeature(t *testing.T) {
	t.Skip("Requires mocking of database, auth - implement when ready")
	ctx := context.Background()
	_, err := DeletePlanFeature(ctx, "test-plan-id", "test-feature")
	require.NoError(t, err)
}

func TestGetSubscription(t *testing.T) {
	t.Skip("Requires mocking of database, auth, verifyOrgMembership - implement when ready")
	ctx := context.Background()
	_, err := GetSubscription(ctx, "test-org-id")
	require.NoError(t, err)
}

func TestCreateCheckoutSession(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation, verifyOrgMembership, Stripe client, cache - implement when ready")
	ctx := context.Background()
	req := &dto.CreateCheckoutSessionRequest{}
	_, err := CreateCheckoutSession(ctx, "test-org-id", req)
	require.NoError(t, err)
}

func TestCreateCustomerPortalSession(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation, verifyOrgMembership, Stripe client - implement when ready")
	ctx := context.Background()
	req := &dto.CreateCustomerPortalSessionRequest{}
	_, err := CreateCustomerPortalSession(ctx, "test-org-id", req)
	require.NoError(t, err)
}

func TestUpdateSubscription(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation, verifyOrgMembership, Stripe client - implement when ready")
	ctx := context.Background()
	req := &dto.UpdateSubscriptionRequest{}
	_, err := UpdateSubscription(ctx, "test-org-id", req)
	require.NoError(t, err)
}

func TestCancelSubscription(t *testing.T) {
	t.Skip("Requires mocking of database, auth, verifyOrgMembership, Stripe client - implement when ready")
	ctx := context.Background()
	_, err := CancelSubscription(ctx, "test-org-id")
	require.NoError(t, err)
}

func TestPauseSubscription(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation, verifyOrgMembership - implement when ready")
	ctx := context.Background()
	req := &dto.PauseSubscriptionRequest{}
	_, err := PauseSubscription(ctx, "test-org-id", req)
	require.NoError(t, err)
}

func TestResumeSubscription(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation, verifyOrgMembership - implement when ready")
	ctx := context.Background()
	req := &dto.ResumeSubscriptionRequest{}
	_, err := ResumeSubscription(ctx, "test-org-id", req)
	require.NoError(t, err)
}

func TestGetInvoices(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation, verifyOrgMembership - implement when ready")
	ctx := context.Background()
	req := &dto.GetInvoicesRequest{}
	_, err := GetInvoices(ctx, "test-org-id", req)
	require.NoError(t, err)
}

func TestCreateRefund(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation, verifyOrgMembership, Stripe client - implement when ready")
	ctx := context.Background()
	req := &dto.RefundRequest{}
	_, err := CreateRefund(ctx, "test-org-id", req)
	require.NoError(t, err)
}

func TestGetSubscriptionUsage(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation, verifyOrgMembership - implement when ready")
	ctx := context.Background()
	req := &dto.GetSubscriptionUsageRequest{}
	_, err := GetSubscriptionUsage(ctx, "test-org-id", req)
	require.NoError(t, err)
}

func TestIncrementUsage(t *testing.T) {
	t.Skip("Requires mocking of database, auth, validation - implement when ready")
	ctx := context.Background()
	req := &dto.IncrementUsageRequest{}
	_, err := IncrementUsage(ctx, "test-org-id", req)
	require.NoError(t, err)
}
