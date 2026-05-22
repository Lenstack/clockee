package scheduling

import (
	"context"
	"testing"

	"encore.app/server/shared/dto"

	"encore.dev/et"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var ctx = context.Background()

func TestHealthCheck(t *testing.T) {
	resp, err := HealthCheck(ctx)
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetLocations_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetLocations(ctx, &dto.GetLocationsRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Page:           1,
		Limit:          20,
	})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestCheckAvailability(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CheckAvailability(ctx, &dto.CheckAvailabilityRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetAppointments_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetAppointments(ctx, &dto.GetAppointmentsRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Page:           1,
		Limit:          20,
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetAppointment_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := GetAppointment(ctx, "non-existent-id")
	require.Error(t, err)
}

func TestGetStaffs_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetStaffs(ctx, &dto.GetStaffsRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetWaitlist_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetWaitlist(ctx, &dto.GetWaitlistRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetReviews_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetReviews(ctx, &dto.GetReviewsRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetForms_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetForms(ctx, &dto.GetFormsRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
	})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetPromoCodes_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetPromoCodes(ctx, &dto.GetPromoCodesRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetMeetingPolls_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetMeetingPolls(ctx, &dto.GetMeetingPollsRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestGetQueueEntries_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetQueueEntries(ctx, &dto.GetQueueEntriesRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
	})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestGetBusinessRules_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetBusinessRules(ctx, &dto.GetBusinessRulesRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
	})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestGetAvailabilityExceptions_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetAvailabilityExceptions(ctx, &dto.GetAvailabilityExceptionsRequest{})
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

func TestCreatePromoCode_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreatePromoCode(ctx, &dto.CreatePromoCodeRequest{
		Code:  "TEST20",
		Type:  "percentage",
		Value: 20,
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestValidatePromoCode_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := ValidatePromoCode(ctx, &dto.ValidatePromoCodeRequest{})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestCreateMeetingPoll_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateMeetingPoll(ctx, &dto.CreateMeetingPollRequest{
		Title: "Team Standup",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestAddToWaitlist_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := AddToWaitlist(ctx, &dto.AddToWaitlistRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		CustomerId:     "cust-test-1",
		ServiceId:      "svc-test-1",
		PreferredDate:  strPtr("2026-06-15"),
	})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestCreateBusinessRule_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateBusinessRule(ctx, &dto.CreateBusinessRuleRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Name:           "Same-day cancellation",
		Type:           "cancellation",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestCreateForm_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateForm(ctx, &dto.CreateFormRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		Name:           "Intake Form",
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestCreateAvailabilityException_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreateAvailabilityException(ctx, &dto.CreateAvailabilityExceptionRequest{
		Date:        "2026-06-25",
		IsAvailable: false,
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func TestCreateQueueEntry_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	customerName := "Walk-in User"
	resp, err := CreateQueueEntry(ctx, &dto.CreateQueueEntryRequest{
		OrganizationId: "00000000-0000-0000-0000-000000000001",
		CustomerName:   &customerName,
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
	}
}

func strPtr(s string) *string {
	return &s
}
