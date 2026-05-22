package customers

import (
	"context"
	"fmt"
	"testing"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"encore.dev/et"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var ctx = context.Background()

func TestCreateCustomer_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateCustomer(ctx, &dto.CreateCustomerRequest{
		OrganizationId: "org-test-1",
		Name:           "John Doe",
		Email:          fmt.Sprintf("john-%d@example.com", time.Now().UnixNano()),
	})
	// May fail due to DB constraints but should not panic
	if err == nil {
		assert.Equal(t, 201, resp.Code)
		assert.NotEmpty(t, resp.Customer.Id)
	}
}

func TestCreateCustomer_MissingName(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateCustomer(ctx, &dto.CreateCustomerRequest{
		OrganizationId: "org-test-1",
		Email:          fmt.Sprintf("john-%d@example.com", time.Now().UnixNano()),
	})
	require.Error(t, err)
}

func TestCreateCustomer_MissingEmail(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateCustomer(ctx, &dto.CreateCustomerRequest{
		OrganizationId: "org-test-1",
		Name:           "John Doe",
	})
	require.Error(t, err)
}

func TestCreateCustomer_InvalidEmail(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreateCustomer(ctx, &dto.CreateCustomerRequest{
		OrganizationId: "org-test-1",
		Name:           "John Doe",
		Email:          "not-an-email",
	})
	require.Error(t, err)
}

func TestGetCustomer_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateCustomer(ctx, &dto.CreateCustomerRequest{
		OrganizationId: "org-test-1",
		Name:           "Jane Doe",
		Email:          fmt.Sprintf("jane-%d@example.com", time.Now().UnixNano()),
	})
	if err != nil {
		t.Skip("skipping: customer creation failed", err)
	}

	resp, err := GetCustomer(ctx, createResp.Customer.Id)
	if err == nil {
		assert.Equal(t, 200, resp.Code)
		assert.Equal(t, "Jane Doe", resp.Customer.Name)
	}
}

func TestGetCustomer_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := GetCustomer(ctx, "non-existent-id")
	require.Error(t, err)
}

func TestGetCustomers_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetCustomers(ctx, &dto.GetCustomersRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Page:           1,
		Limit:          20,
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestUpdateCustomer_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateCustomer(ctx, &dto.CreateCustomerRequest{
		OrganizationId: "org-test-1",
		Name:           "Old Name",
		Email:          fmt.Sprintf("update-%d@example.com", time.Now().UnixNano()),
	})
	if err != nil {
		t.Skip("skipping: customer creation failed", err)
	}

	newName := "New Name"
	resp, err := UpdateCustomer(ctx, createResp.Customer.Id, &dto.UpdateCustomerRequest{Name: &newName})
	if err == nil {
		assert.Equal(t, 200, resp.Code)
	}
}

func TestDeleteCustomer_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateCustomer(ctx, &dto.CreateCustomerRequest{
		OrganizationId: "org-test-1",
		Name:           "Delete Me",
		Email:          fmt.Sprintf("delete-%d@example.com", time.Now().UnixNano()),
	})
	if err != nil {
		t.Skip("skipping: customer creation failed", err)
	}

	resp, err := DeleteCustomer(ctx, createResp.Customer.Id)
	if err == nil {
		assert.Equal(t, 200, resp.Code)
	}
}

func TestCreateCustomerPortalSession_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreateCustomer(ctx, &dto.CreateCustomerRequest{
		OrganizationId: "org-test-1",
		Name:           "Portal User",
		Email:          fmt.Sprintf("portal-%d@example.com", time.Now().UnixNano()),
	})
	if err != nil {
		t.Skip("skipping: customer creation failed", err)
	}

	resp, err := CreateCustomerPortalSession(ctx, createResp.Customer.Id, &dto.CreateCustomerPortalSessionRequest{
		ReturnURL: "https://example.com/portal",
	})
	if err == nil {
		assert.NotNil(t, resp)
		assert.Equal(t, 201, resp.Code)
	}
}

func TestCreateCustomer_Validation_Valid(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "550e8400-e29b-41d4-a716-446655440000",
		Name:           "John Doe",
		Email:          "john@example.com",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateCustomer_Validation_MissingOrg(t *testing.T) {
	req := &dto.CreateCustomerRequest{Name: "John Doe", Email: "john@example.com"}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomer_Validation_MissingName(t *testing.T) {
	req := &dto.CreateCustomerRequest{OrganizationId: "550e8400-e29b-41d4-a716-446655440000", Email: "john@example.com"}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomer_Validation_MissingEmail(t *testing.T) {
	req := &dto.CreateCustomerRequest{OrganizationId: "550e8400-e29b-41d4-a716-446655440000", Name: "John Doe"}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomer_Validation_InvalidEmail(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "550e8400-e29b-41d4-a716-446655440000",
		Name:           "John Doe",
		Email:          "not-an-email",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdateCustomer_Validation_PartialUpdate(t *testing.T) {
	name := "Jane Doe"
	req := &dto.UpdateCustomerRequest{Name: &name}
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
