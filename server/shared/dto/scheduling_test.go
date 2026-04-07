package dto_test

import (
	"encoding/json"
	"testing"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// ============================================================================
// CREATE LOCATION
// ============================================================================

func TestCreateLocationRequest_Valid(t *testing.T) {
	req := &dto.CreateLocationRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Downtown Office",
		Slug:           "downtown-office",
		Type:           "physical",
		Timezone:       "America/New_York",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateLocationRequest_MissingOrg(t *testing.T) {
	req := &dto.CreateLocationRequest{
		Name:     "Downtown Office",
		Slug:     "downtown-office",
		Type:     "physical",
		Timezone: "America/New_York",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateLocationRequest_MissingName(t *testing.T) {
	req := &dto.CreateLocationRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Slug:           "downtown-office",
		Type:           "physical",
		Timezone:       "America/New_York",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateLocationRequest_MissingSlug(t *testing.T) {
	req := &dto.CreateLocationRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Downtown Office",
		Type:           "physical",
		Timezone:       "America/New_York",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateLocationRequest_MissingType(t *testing.T) {
	req := &dto.CreateLocationRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Downtown Office",
		Slug:           "downtown-office",
		Timezone:       "America/New_York",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateLocationRequest_MissingTimezone(t *testing.T) {
	req := &dto.CreateLocationRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Downtown Office",
		Slug:           "downtown-office",
		Type:           "physical",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateLocationRequest_ValidTypes(t *testing.T) {
	types := []string{"physical", "virtual", "hybrid", "mobile", "phone", "video", "custom"}
	for _, typ := range types {
		t.Run(typ, func(t *testing.T) {
			req := &dto.CreateLocationRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				Name:           "Test Location",
				Slug:           "test-location",
				Type:           typ,
				Timezone:       "UTC",
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateLocationRequest_InvalidType(t *testing.T) {
	req := &dto.CreateLocationRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Downtown Office",
		Slug:           "downtown-office",
		Type:           "invalid_type",
		Timezone:       "America/New_York",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateLocationRequest_NameTooLong(t *testing.T) {
	req := &dto.CreateLocationRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           string(make([]byte, 201)),
		Slug:           "downtown-office",
		Type:           "physical",
		Timezone:       "America/New_York",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateLocationRequest_SlugTooLong(t *testing.T) {
	req := &dto.CreateLocationRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Downtown Office",
		Slug:           string(make([]byte, 101)),
		Type:           "physical",
		Timezone:       "America/New_York",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE SERVICE
// ============================================================================

func TestCreateServiceRequest_Valid(t *testing.T) {
	req := &dto.CreateServiceRequest{
		OrganizationId:   "123e4567-e89b-12d3-a456-426614174000",
		Name:             "Haircut",
		Slug:             "haircut",
		Duration:         30,
		Currency:         "usd",
		ConfirmationType: "instant",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateServiceRequest_MissingOrg(t *testing.T) {
	req := &dto.CreateServiceRequest{
		Name:             "Haircut",
		Slug:             "haircut",
		Duration:         30,
		Currency:         "usd",
		ConfirmationType: "instant",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateServiceRequest_MissingName(t *testing.T) {
	req := &dto.CreateServiceRequest{
		OrganizationId:   "123e4567-e89b-12d3-a456-426614174000",
		Slug:             "haircut",
		Duration:         30,
		Currency:         "usd",
		ConfirmationType: "instant",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateServiceRequest_ZeroDuration(t *testing.T) {
	req := &dto.CreateServiceRequest{
		OrganizationId:   "123e4567-e89b-12d3-a456-426614174000",
		Name:             "Haircut",
		Slug:             "haircut",
		Duration:         0,
		Currency:         "usd",
		ConfirmationType: "instant",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateServiceRequest_MissingCurrency(t *testing.T) {
	req := &dto.CreateServiceRequest{
		OrganizationId:   "123e4567-e89b-12d3-a456-426614174000",
		Name:             "Haircut",
		Slug:             "haircut",
		Duration:         30,
		ConfirmationType: "instant",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateServiceRequest_MissingConfirmationType(t *testing.T) {
	req := &dto.CreateServiceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Name:           "Haircut",
		Slug:           "haircut",
		Duration:       30,
		Currency:       "usd",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateServiceRequest_ValidConfirmationTypes(t *testing.T) {
	types := []string{"instant", "manual", "conditional"}
	for _, ct := range types {
		t.Run(ct, func(t *testing.T) {
			req := &dto.CreateServiceRequest{
				OrganizationId:   "123e4567-e89b-12d3-a456-426614174000",
				Name:             "Haircut",
				Slug:             "haircut",
				Duration:         30,
				Currency:         "usd",
				ConfirmationType: ct,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateServiceRequest_InvalidConfirmationType(t *testing.T) {
	req := &dto.CreateServiceRequest{
		OrganizationId:   "123e4567-e89b-12d3-a456-426614174000",
		Name:             "Haircut",
		Slug:             "haircut",
		Duration:         30,
		Currency:         "usd",
		ConfirmationType: "invalid",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateServiceRequest_NameTooLong(t *testing.T) {
	req := &dto.CreateServiceRequest{
		OrganizationId:   "123e4567-e89b-12d3-a456-426614174000",
		Name:             string(make([]byte, 201)),
		Slug:             "haircut",
		Duration:         30,
		Currency:         "usd",
		ConfirmationType: "instant",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE APPOINTMENT
// ============================================================================

func TestCreateAppointmentRequest_Valid(t *testing.T) {
	now := time.Now()
	req := &dto.CreateAppointmentRequest{
		OrganizationId:  "123e4567-e89b-12d3-a456-426614174000",
		ServiceId:       "123e4567-e89b-12d3-a456-426614174001",
		CustomerId:      "123e4567-e89b-12d3-a456-426614174002",
		StartTime:       now,
		EndTime:         now.Add(30 * time.Minute),
		Timezone:        "America/New_York",
		DurationMinutes: 30,
		Source:          "webchat",
		Currency:        "usd",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAppointmentRequest_MissingOrg(t *testing.T) {
	now := time.Now()
	req := &dto.CreateAppointmentRequest{
		ServiceId:       "123e4567-e89b-12d3-a456-426614174001",
		CustomerId:      "123e4567-e89b-12d3-a456-426614174002",
		StartTime:       now,
		EndTime:         now.Add(30 * time.Minute),
		Timezone:        "America/New_York",
		DurationMinutes: 30,
		Source:          "webchat",
		Currency:        "usd",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAppointmentRequest_MissingServiceId(t *testing.T) {
	now := time.Now()
	req := &dto.CreateAppointmentRequest{
		OrganizationId:  "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:      "123e4567-e89b-12d3-a456-426614174002",
		StartTime:       now,
		EndTime:         now.Add(30 * time.Minute),
		Timezone:        "America/New_York",
		DurationMinutes: 30,
		Source:          "webchat",
		Currency:        "usd",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAppointmentRequest_MissingCustomerId(t *testing.T) {
	now := time.Now()
	req := &dto.CreateAppointmentRequest{
		OrganizationId:  "123e4567-e89b-12d3-a456-426614174000",
		ServiceId:       "123e4567-e89b-12d3-a456-426614174001",
		StartTime:       now,
		EndTime:         now.Add(30 * time.Minute),
		Timezone:        "America/New_York",
		DurationMinutes: 30,
		Source:          "webchat",
		Currency:        "usd",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAppointmentRequest_MissingTimezone(t *testing.T) {
	now := time.Now()
	req := &dto.CreateAppointmentRequest{
		OrganizationId:  "123e4567-e89b-12d3-a456-426614174000",
		ServiceId:       "123e4567-e89b-12d3-a456-426614174001",
		CustomerId:      "123e4567-e89b-12d3-a456-426614174002",
		StartTime:       now,
		EndTime:         now.Add(30 * time.Minute),
		DurationMinutes: 30,
		Source:          "webchat",
		Currency:        "usd",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAppointmentRequest_MissingCurrency(t *testing.T) {
	now := time.Now()
	req := &dto.CreateAppointmentRequest{
		OrganizationId:  "123e4567-e89b-12d3-a456-426614174000",
		ServiceId:       "123e4567-e89b-12d3-a456-426614174001",
		CustomerId:      "123e4567-e89b-12d3-a456-426614174002",
		StartTime:       now,
		EndTime:         now.Add(30 * time.Minute),
		Timezone:        "America/New_York",
		DurationMinutes: 30,
		Source:          "webchat",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAppointmentRequest_ZeroDuration(t *testing.T) {
	now := time.Now()
	req := &dto.CreateAppointmentRequest{
		OrganizationId:  "123e4567-e89b-12d3-a456-426614174000",
		ServiceId:       "123e4567-e89b-12d3-a456-426614174001",
		CustomerId:      "123e4567-e89b-12d3-a456-426614174002",
		StartTime:       now,
		EndTime:         now.Add(30 * time.Minute),
		Timezone:        "America/New_York",
		DurationMinutes: 0,
		Source:          "webchat",
		Currency:        "usd",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreateAppointmentRequest_ValidSources(t *testing.T) {
	sources := []string{
		"whatsapp", "instagram", "facebook_messenger", "telegram", "webchat",
		"booking_page", "api", "staff_manual", "import", "pos", "phone", "walk_in", "referral",
	}
	now := time.Now()
	for _, src := range sources {
		t.Run(src, func(t *testing.T) {
			req := &dto.CreateAppointmentRequest{
				OrganizationId:  "123e4567-e89b-12d3-a456-426614174000",
				ServiceId:       "123e4567-e89b-12d3-a456-426614174001",
				CustomerId:      "123e4567-e89b-12d3-a456-426614174002",
				StartTime:       now,
				EndTime:         now.Add(30 * time.Minute),
				Timezone:        "America/New_York",
				DurationMinutes: 30,
				Source:          src,
				Currency:        "usd",
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestCreateAppointmentRequest_InvalidSource(t *testing.T) {
	now := time.Now()
	req := &dto.CreateAppointmentRequest{
		OrganizationId:  "123e4567-e89b-12d3-a456-426614174000",
		ServiceId:       "123e4567-e89b-12d3-a456-426614174001",
		CustomerId:      "123e4567-e89b-12d3-a456-426614174002",
		StartTime:       now,
		EndTime:         now.Add(30 * time.Minute),
		Timezone:        "America/New_York",
		DurationMinutes: 30,
		Source:          "invalid_source",
		Currency:        "usd",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// UPDATE APPOINTMENT STATUS
// ============================================================================

func TestUpdateAppointmentStatusRequest_Valid(t *testing.T) {
	statuses := []string{"confirmed", "completed", "cancelled", "no_show"}
	for _, status := range statuses {
		t.Run(status, func(t *testing.T) {
			req := &dto.UpdateAppointmentStatusRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				Status:         status,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestUpdateAppointmentStatusRequest_MissingOrg(t *testing.T) {
	req := &dto.UpdateAppointmentStatusRequest{
		Status: "confirmed",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdateAppointmentStatusRequest_MissingStatus(t *testing.T) {
	req := &dto.UpdateAppointmentStatusRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdateAppointmentStatusRequest_InvalidStatus(t *testing.T) {
	req := &dto.UpdateAppointmentStatusRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Status:         "invalid_status",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdateAppointmentStatusRequest_WithCancellationReason(t *testing.T) {
	req := &dto.UpdateAppointmentStatusRequest{
		OrganizationId:     "123e4567-e89b-12d3-a456-426614174000",
		Status:             "cancelled",
		CancellationReason: "Customer requested cancellation",
		RefundEligible:     true,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE WAITLIST
// ============================================================================

func TestCreateWaitlistRequest_Valid(t *testing.T) {
	req := &dto.CreateWaitlistRequest{
		Name: "VIP Waitlist",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateWaitlistRequest_Minimal(t *testing.T) {
	// Name has no required validation tag, so empty is valid
	req := &dto.CreateWaitlistRequest{}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateWaitlistRequest_WithAllFields(t *testing.T) {
	serviceId := "123e4567-e89b-12d3-a456-426614174000"
	desc := "Waitlist for VIP customers"
	maxSize := 50
	req := &dto.CreateWaitlistRequest{
		ServiceId:            &serviceId,
		Name:                 "VIP Waitlist",
		Description:          &desc,
		MaxSize:              &maxSize,
		IsActive:             true,
		AutoPromote:          true,
		NotifyOnAvailability: true,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// CREATE AVAILABILITY EXCEPTION
// ============================================================================

func TestCreateAvailabilityExceptionRequest_Valid(t *testing.T) {
	req := &dto.CreateAvailabilityExceptionRequest{
		Date:        "2024-12-25",
		IsAvailable: false,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAvailabilityExceptionRequest_Minimal(t *testing.T) {
	// Date has no required validation tag, so empty is valid
	req := &dto.CreateAvailabilityExceptionRequest{
		IsAvailable: false,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreateAvailabilityExceptionRequest_WithStaffId(t *testing.T) {
	staffId := "123e4567-e89b-12d3-a456-426614174000"
	startTime := "09:00"
	endTime := "17:00"
	reason := "Holiday"
	req := &dto.CreateAvailabilityExceptionRequest{
		StaffId:     &staffId,
		Date:        "2024-12-25",
		IsAvailable: false,
		StartTime:   &startTime,
		EndTime:     &endTime,
		Reason:      &reason,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// RESPONSE JSON SERIALIZATION
// ============================================================================

func TestCreateLocationResponse_JSON(t *testing.T) {
	resp := &dto.CreateLocationResponse{
		Code:       201,
		Message:    "location created successfully",
		LocationId: "loc_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateLocationResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.LocationId, decoded.LocationId)
}

func TestCreateServiceResponse_JSON(t *testing.T) {
	resp := &dto.CreateServiceResponse{
		Code:      201,
		Message:   "service created successfully",
		ServiceId: "svc_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateServiceResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.ServiceId, decoded.ServiceId)
}

func TestCreateAppointmentResponse_JSON(t *testing.T) {
	resp := &dto.CreateAppointmentResponse{
		Code:          201,
		Message:       "appointment created successfully",
		AppointmentId: "apt_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreateAppointmentResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.AppointmentId, decoded.AppointmentId)
}

func TestUpdateAppointmentStatusResponse_JSON(t *testing.T) {
	resp := &dto.UpdateAppointmentStatusResponse{
		Code:    200,
		Message: "appointment status updated successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.UpdateAppointmentStatusResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}

func TestCancelAppointmentResponse_JSON(t *testing.T) {
	resp := &dto.CancelAppointmentResponse{
		Code:    200,
		Message: "appointment cancelled successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CancelAppointmentResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}

func TestConfirmAppointmentResponse_JSON(t *testing.T) {
	resp := &dto.ConfirmAppointmentResponse{
		Code:    200,
		Message: "appointment confirmed successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.ConfirmAppointmentResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}
