package dto_test

import (
	"encoding/json"
	"testing"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// ============================================================================
// CREATE CUSTOMER
// ============================================================================

func TestCreateCustomerRequest_Valid(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "John Doe",
		Email:          "john@example.com",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateCustomerRequest_MissingOrg(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		Name:  "John Doe",
		Email: "john@example.com",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerRequest_MissingName(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Email:          "john@example.com",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerRequest_MissingEmail(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "John Doe",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerRequest_InvalidEmail(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "John Doe",
		Email:          "not-an-email",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerRequest_InvalidOrgUUID(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "not-a-uuid",
		Name:           "John Doe",
		Email:          "john@example.com",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerRequest_ValidGender(t *testing.T) {
	genders := []string{"male", "female", "non_binary", "prefer_not_to_say", "other"}
	for _, g := range genders {
		t.Run(g, func(t *testing.T) {
			req := &dto.CreateCustomerRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				Name:           "John Doe",
				Email:          "john@example.com",
				Gender:         &g,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateCustomerRequest_InvalidGender(t *testing.T) {
	g := "invalid_gender"
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "John Doe",
		Email:          "john@example.com",
		Gender:         &g,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerRequest_ValidSegment(t *testing.T) {
	segments := []string{"new", "returning", "vip", "at_risk", "churned", "prospect"}
	for _, s := range segments {
		t.Run(s, func(t *testing.T) {
			req := &dto.CreateCustomerRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				Name:           "John Doe",
				Email:          "john@example.com",
				Segment:        &s,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateCustomerRequest_InvalidSegment(t *testing.T) {
	s := "invalid_segment"
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "John Doe",
		Email:          "john@example.com",
		Segment:        &s,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerRequest_NameTooLong(t *testing.T) {
	req := &dto.CreateCustomerRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           string(make([]byte, 256)),
		Email:          "john@example.com",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// UPDATE CUSTOMER
// ============================================================================

func TestUpdateCustomerRequest_Valid(t *testing.T) {
	name := "Jane Doe"
	req := &dto.UpdateCustomerRequest{
		Name: &name,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestUpdateCustomerRequest_AllFields(t *testing.T) {
	name := "Jane Doe"
	email := "jane@example.com"
	phone := "+1234567890"
	gender := "female"
	segment := "vip"
	req := &dto.UpdateCustomerRequest{
		Name:    &name,
		Email:   &email,
		Phone:   &phone,
		Gender:  &gender,
		Segment: &segment,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestUpdateCustomerRequest_InvalidEmail(t *testing.T) {
	email := "not-an-email"
	req := &dto.UpdateCustomerRequest{
		Email: &email,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdateCustomerRequest_InvalidGender(t *testing.T) {
	g := "invalid"
	req := &dto.UpdateCustomerRequest{
		Gender: &g,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdateCustomerRequest_InvalidSegment(t *testing.T) {
	s := "invalid"
	req := &dto.UpdateCustomerRequest{
		Segment: &s,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdateCustomerRequest_Empty(t *testing.T) {
	req := &dto.UpdateCustomerRequest{}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// CUSTOMER MEMBERSHIP
// ============================================================================

func TestCreateCustomerMembershipRequest_Valid(t *testing.T) {
	req := &dto.CreateCustomerMembershipRequest{
		CustomerId:   "123e4567-e89b-12d3-a456-426614174000",
		MembershipId: "123e4567-e89b-12d3-a456-426614174001",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateCustomerMembershipRequest_MissingMembershipId(t *testing.T) {
	req := &dto.CreateCustomerMembershipRequest{
		CustomerId: "123e4567-e89b-12d3-a456-426614174000",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerMembershipRequest_InvalidMembershipUUID(t *testing.T) {
	req := &dto.CreateCustomerMembershipRequest{
		CustomerId:   "123e4567-e89b-12d3-a456-426614174000",
		MembershipId: "not-a-uuid",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CUSTOMER PACKAGE
// ============================================================================

func ptrInt(i int) *int { return &i }

func TestCreateCustomerPackageRequest_Valid(t *testing.T) {
	req := &dto.CreateCustomerPackageRequest{
		CustomerId:    "123e4567-e89b-12d3-a456-426614174000",
		PackageId:     "123e4567-e89b-12d3-a456-426614174001",
		SessionsTotal: ptrInt(10),
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateCustomerPackageRequest_MissingPackageId(t *testing.T) {
	req := &dto.CreateCustomerPackageRequest{
		CustomerId: "123e4567-e89b-12d3-a456-426614174000",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerPackageRequest_ZeroSessions(t *testing.T) {
	sessions := 0
	req := &dto.CreateCustomerPackageRequest{
		CustomerId:    "123e4567-e89b-12d3-a456-426614174000",
		PackageId:     "123e4567-e89b-12d3-a456-426614174001",
		SessionsTotal: &sessions,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerPackageRequest_NegativeSessions(t *testing.T) {
	sessions := -5
	req := &dto.CreateCustomerPackageRequest{
		CustomerId:    "123e4567-e89b-12d3-a456-426614174000",
		PackageId:     "123e4567-e89b-12d3-a456-426614174001",
		SessionsTotal: &sessions,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateCustomerPackageRequest_InvalidPackageUUID(t *testing.T) {
	req := &dto.CreateCustomerPackageRequest{
		CustomerId: "123e4567-e89b-12d3-a456-426614174000",
		PackageId:  "not-a-uuid",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// RESPONSE JSON SERIALIZATION
// ============================================================================

func TestCreateCustomerResponse_JSON(t *testing.T) {
	resp := &dto.CreateCustomerResponse{
		Code:    201,
		Message: "customer created successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateCustomerResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.Message, decoded.Message)
}

func TestUpdateCustomerResponse_JSON(t *testing.T) {
	resp := &dto.UpdateCustomerResponse{
		Code:    200,
		Message: "customer updated successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.UpdateCustomerResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}

func TestCreateCustomerMembershipResponse_JSON(t *testing.T) {
	resp := &dto.CreateCustomerMembershipResponse{
		Code:    201,
		Message: "membership assigned successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateCustomerMembershipResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}

func TestCreateCustomerPackageResponse_JSON(t *testing.T) {
	resp := &dto.CreateCustomerPackageResponse{
		Code:    201,
		Message: "package assigned successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateCustomerPackageResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}
