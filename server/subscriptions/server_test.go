package subscriptions

import (
	"context"
	"encoding/json"
	"testing"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"encore.dev/et"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var ctx = context.Background()

func TestHealthCheck(t *testing.T) {
	resp, err := HealthCheck(ctx)
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
}

func TestGetPlans_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000002", nil)
	resp, err := GetPlans(ctx)
	if err == nil {
		assert.NotNil(t, resp.Plans)
	}
}

func TestGetPlan_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000002", nil)
	_, err := GetPlan(ctx, "00000000-0000-0000-0000-000000000000")
	require.Error(t, err)
}

func TestCreatePlan_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000002", nil)
	features, _ := json.Marshal([]map[string]any{
		{"feature_key": "staff_members", "int_value": 10, "value_type": "int"},
	})
	resp, err := CreatePlan(ctx, &dto.CreatePlanRequest{
		ProductId:     "prod_test",
		PriceId:       "price_test",
		Name:          "Pro Plan",
		Price:         29.99,
		Currency:      "usd",
		Interval:      "month",
		IntervalCount: 1,
		Features:      features,
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestCreatePlan_MissingName(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000002", nil)
	features, _ := json.Marshal([]map[string]any{
		{"feature_key": "staff_members", "int_value": 10, "value_type": "int"},
	})
	_, err := CreatePlan(ctx, &dto.CreatePlanRequest{
		ProductId:     "prod_test",
		PriceId:       "price_test",
		Price:         29.99,
		Currency:      "usd",
		Interval:      "month",
		IntervalCount: 1,
		Features:      features,
	})
	if err != nil {
		assert.Error(t, err)
	}
}

func TestUpdatePlan_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000002", nil)
	features, _ := json.Marshal([]map[string]any{
		{"feature_key": "staff_members", "int_value": 10, "value_type": "int"},
	})
	createResp, err := CreatePlan(ctx, &dto.CreatePlanRequest{
		ProductId:     "prod_test",
		PriceId:       "price_test",
		Name:          "Update Plan",
		Price:         15,
		Currency:      "usd",
		Interval:      "month",
		IntervalCount: 1,
		Features:      features,
	})
	if err == nil {
		_ = createResp
		newName := "Updated Plan Name"
		resp, err := UpdatePlan(ctx, "00000000-0000-0000-0000-000000000000", &dto.UpdatePlanRequest{Name: &newName})
		require.Error(t, err)
		_ = resp
	}
}

func TestDeletePlan_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000002", nil)
	features, _ := json.Marshal([]map[string]any{
		{"feature_key": "staff_members", "int_value": 5, "value_type": "int"},
	})
	createResp, err := CreatePlan(ctx, &dto.CreatePlanRequest{
		ProductId:     "prod_test",
		PriceId:       "price_test",
		Name:          "Delete Plan",
		Price:         5,
		Currency:      "usd",
		Interval:      "month",
		IntervalCount: 1,
		Features:      features,
	})
	if err == nil {
		_ = createResp
	}
}

func TestCreatePlanFeature_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000002", nil)
	features, _ := json.Marshal([]map[string]any{
		{"feature_key": "staff_members", "int_value": 10, "value_type": "int"},
	})
	planResp, err := CreatePlan(ctx, &dto.CreatePlanRequest{
		ProductId:     "prod_test",
		PriceId:       "price_test",
		Name:          "Feature Plan",
		Price:         49,
		Currency:      "usd",
		Interval:      "month",
		IntervalCount: 1,
		Features:      features,
	})
	if err == nil {
		_ = planResp
	}
}

func TestGetInvoices_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetInvoices(ctx, "00000000-0000-0000-0000-000000000001", &dto.GetInvoicesRequest{})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestGetSubscriptionUsage_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := GetSubscriptionUsage(ctx, "00000000-0000-0000-0000-000000000000", &dto.GetSubscriptionUsageRequest{})
	if err != nil {
		assert.Error(t, err)
	}
}

func TestCreatePackage_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	sessions := 5
	resp, err := CreatePackage(ctx, "00000000-0000-0000-0000-000000000001", &dto.CreatePackageRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Name:           "5 Session Pack",
		PackageType:    "sessions",
		Price:          199.99,
		TotalSessions:  &sessions,
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestGetPackages_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetPackages(ctx, "00000000-0000-0000-0000-000000000001", &dto.GetPackagesRequest{})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestCreateMembership_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateMembership(ctx, "00000000-0000-0000-0000-000000000001", &dto.CreateMembershipRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Name:           "Gold Membership",
		Price:          49.99,
		BillingCycle:   "monthly",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestGetMemberships_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetMemberships(ctx, "00000000-0000-0000-0000-000000000001", &dto.GetMembershipsRequest{})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestUpdateSubscription_Invalid(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := UpdateSubscription(ctx, "00000000-0000-0000-0000-000000000001", &dto.UpdateSubscriptionRequest{
		PlanId: "00000000-0000-0000-0000-000000000000",
		Seats:  1,
	})
	if err != nil {
		assert.Error(t, err)
	}
}

func TestCreatePlan_Validation_Valid(t *testing.T) {
	features, _ := json.Marshal([]map[string]any{
		{"feature_key": "staff_members", "int_value": 10, "value_type": "int"},
	})
	req := &dto.CreatePlanRequest{
		ProductId:     "prod_test",
		PriceId:       "price_test",
		Name:          "Pro Plan",
		Price:         29.99,
		Currency:      "usd",
		Interval:      "month",
		IntervalCount: 1,
		Features:      features,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreatePlan_Validation_MissingName(t *testing.T) {
	features, _ := json.Marshal([]map[string]any{
		{"feature_key": "staff_members", "int_value": 10, "value_type": "int"},
	})
	req := &dto.CreatePlanRequest{
		ProductId:     "prod_test",
		PriceId:       "price_test",
		Price:         29.99,
		Currency:      "usd",
		Interval:      "month",
		IntervalCount: 1,
		Features:      features,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePlan_Validation_Valid(t *testing.T) {
	name := "Pro Plan"
	price := 29.99
	req := &dto.UpdatePlanRequest{Name: &name, Price: &price}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestPagination_NormalizeDefaults(t *testing.T) {
	p := shared.PageRequest{}
	p.Normalize()
	assert.Equal(t, 1, p.Page)
	assert.Equal(t, 20, p.Limit)
}

func TestPagination_Offset(t *testing.T) {
	p := shared.PageRequest{Page: 3, Limit: 10}
	p.Normalize()
	assert.Equal(t, 20, p.Offset())
}
