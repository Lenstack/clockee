package customers

import (
	"testing"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"github.com/stretchr/testify/assert"
)

// ============================================================================
// CREATE CUSTOMER VALIDATION TESTS
// ============================================================================

func TestCreateCustomer_Validation_Valid(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "John Doe",
		Email:          "john@example.com",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateCustomer_Validation_MissingOrg(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		Name:  "John Doe",
		Email: "john@example.com",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomer_Validation_MissingName(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Email:          "john@example.com",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomer_Validation_MissingEmail(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "John Doe",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomer_Validation_InvalidEmail(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "John Doe",
		Email:          "not-an-email",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// UPDATE CUSTOMER VALIDATION TESTS
// ============================================================================

func TestUpdateCustomer_Validation_PartialUpdate(t *testing.T) {
	name := "Jane Doe"
	req := &dto.UpdateCustomerRequest{
		Name: &name,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestUpdateCustomer_Validation_InvalidEmail(t *testing.T) {
	email := "not-an-email"
	req := &dto.UpdateCustomerRequest{
		Email: &email,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CUSTOMER MEMBERSHIP VALIDATION TESTS
// ============================================================================

func TestCreateCustomerMembership_Validation_Valid(t *testing.T) {
	req := &dto.CreateCustomerMembershipRequest{
		MembershipId: "123e4567-e89b-12d3-a456-426614174000",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateCustomerMembership_Validation_MissingMembershipId(t *testing.T) {
	req := &dto.CreateCustomerMembershipRequest{}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CUSTOMER PACKAGE VALIDATION TESTS
// ============================================================================

func TestCreateCustomerPackage_Validation_Valid(t *testing.T) {
	req := &dto.CreateCustomerPackageRequest{
		PackageId: "123e4567-e89b-12d3-a456-426614174000",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateCustomerPackage_Validation_MissingPackageId(t *testing.T) {
	req := &dto.CreateCustomerPackageRequest{}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// PAGINATION TESTS
// ============================================================================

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
