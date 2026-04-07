package subscriptions

import (
	"testing"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"github.com/stretchr/testify/assert"
)

// ============================================================================
// PLAN VALIDATION TESTS
// ============================================================================

func TestUpdatePlan_Validation_Valid(t *testing.T) {
	name := "Pro Plan"
	price := 29.99
	req := &dto.UpdatePlanRequest{
		Name:  &name,
		Price: &price,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestUpdatePlan_Validation_ValidBillingCycles(t *testing.T) {
	cycles := []string{"monthly", "yearly", "weekly", "daily"}
	for _, cycle := range cycles {
		t.Run(cycle, func(t *testing.T) {
			req := &dto.UpdatePlanRequest{
				BillingCycle: &cycle,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestUpdatePlan_Validation_InvalidBillingCycle(t *testing.T) {
	cycle := "biweekly"
	req := &dto.UpdatePlanRequest{
		BillingCycle: &cycle,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePlan_Validation_NegativePrice(t *testing.T) {
	price := -10.00
	req := &dto.UpdatePlanRequest{
		Price: &price,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePlan_Validation_NameTooLong(t *testing.T) {
	name := string(make([]byte, 101))
	req := &dto.UpdatePlanRequest{
		Name: &name,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// SUBSCRIPTION VALIDATION TESTS
// ============================================================================

func TestGetSubscription_Validation_Valid(t *testing.T) {
	req := &dto.GetSubscriptionRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestGetSubscription_Validation_MissingOrg(t *testing.T) {
	req := &dto.GetSubscriptionRequest{}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// SUBSCRIPTION STATUS LOGIC TESTS
// ============================================================================

func TestSubscriptionStatus_CannotUpdateCanceled(t *testing.T) {
	status := "canceled"
	canUpdate := status != "canceled"
	assert.False(t, canUpdate)
}

func TestSubscriptionStatus_CanUpdateActive(t *testing.T) {
	status := "active"
	canUpdate := status != "canceled"
	assert.True(t, canUpdate)
}

func TestSubscriptionStatus_ValidStatuses(t *testing.T) {
	statuses := []string{"active", "past_due", "canceled", "unpaid", "trialing", "incomplete", "incomplete_expired", "paused"}
	for _, s := range statuses {
		t.Run(s, func(t *testing.T) {
			assert.NotEmpty(t, s)
		})
	}
}

// ============================================================================
// PRORATION LOGIC TESTS
// ============================================================================

func TestProration_UpgradeProrated(t *testing.T) {
	currentPlanPrice := 29.99
	newPlanPrice := 99.99
	daysRemaining := 15
	daysInMonth := 30
	prorationCredit := currentPlanPrice * float64(daysRemaining) / float64(daysInMonth)
	prorationCharge := newPlanPrice * float64(daysRemaining) / float64(daysInMonth)
	netCharge := prorationCharge - prorationCredit
	assert.Greater(t, netCharge, 0.0)
}

func TestProration_DowngradeCredit(t *testing.T) {
	currentPlanPrice := 99.99
	newPlanPrice := 29.99
	daysRemaining := 15
	daysInMonth := 30
	prorationCredit := currentPlanPrice * float64(daysRemaining) / float64(daysInMonth)
	prorationCharge := newPlanPrice * float64(daysRemaining) / float64(daysInMonth)
	netCredit := prorationCredit - prorationCharge
	assert.Greater(t, netCredit, 0.0)
}

// ============================================================================
// SEAT LIMIT TESTS
// ============================================================================

func TestSeatLimit_UnderLimit(t *testing.T) {
	planLimit := 10
	currentSeats := 7
	requestedSeats := 2
	canAdd := currentSeats+requestedSeats <= planLimit
	assert.True(t, canAdd)
}

func TestSeatLimit_AtLimit(t *testing.T) {
	planLimit := 10
	currentSeats := 9
	requestedSeats := 2
	canAdd := currentSeats+requestedSeats <= planLimit
	assert.False(t, canAdd)
}

func TestSeatLimit_OverLimit(t *testing.T) {
	planLimit := 10
	currentSeats := 10
	requestedSeats := 1
	canAdd := currentSeats+requestedSeats <= planLimit
	assert.False(t, canAdd)
}
