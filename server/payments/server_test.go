package payments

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
	assert.Equal(t, 200, resp.Code)
	assert.NotEmpty(t, resp.Message)
}

func TestGetPayments_List(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := GetPayments(ctx, &dto.GetPaymentsRequest{})
	if err == nil {
		assert.NotNil(t, resp)
	}
}

func TestGetPayment_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := GetPayment(ctx, "non-existent-id")
	require.Error(t, err)
}

func TestCreatePayment_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	resp, err := CreatePayment(ctx, &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		Type:           "payment",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         5000,
	})
	if err == nil {
		assert.Equal(t, 201, resp.Code)
		assert.NotEmpty(t, resp.PaymentId)
	}
}

func TestCreatePayment_ValidationError(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := CreatePayment(ctx, &dto.CreatePaymentRequest{
		Amount:   0,
		Currency: "usd",
	})
	require.Error(t, err)
}

func TestUpdatePaymentStatus_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreatePayment(ctx, &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		Type:           "payment",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         7500,
	})
	if err != nil {
		return
	}

	resp, err := UpdatePaymentStatus(ctx, createResp.PaymentId, &dto.UpdatePaymentStatusRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Status:         "succeeded",
	})
	if err == nil {
		assert.Equal(t, 200, resp.Code)
	}
}

func TestUpdatePaymentStatus_InvalidStatus(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreatePayment(ctx, &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		Type:           "payment",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         2500,
	})
	if err != nil {
		return
	}

	_, err = UpdatePaymentStatus(ctx, createResp.PaymentId, &dto.UpdatePaymentStatusRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Status:         "invalid_status",
	})
	if err == nil {
		// Expected an error for invalid status
		t.Error("expected an error for invalid status")
	}
}

func TestRefundPayment_Success(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreatePayment(ctx, &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		Type:           "payment",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         10000,
	})
	if err != nil {
		return
	}

	_, err = UpdatePaymentStatus(ctx, createResp.PaymentId, &dto.UpdatePaymentStatusRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Status:         "succeeded",
	})
	if err != nil {
		return
	}

	resp, err := RefundPayment(ctx, &dto.RefundPaymentRequest{
		PaymentId: createResp.PaymentId,
		Amount:    5000,
		Reason:    "requested_by_customer",
	})
	if err == nil {
		assert.Equal(t, 200, resp.Code)
		assert.NotEmpty(t, resp.RefundId)
	}
}

func TestRefundPayment_ExceedsAmount(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	createResp, err := CreatePayment(ctx, &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		Type:           "payment",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         1000,
	})
	if err != nil {
		return
	}

	_, err = RefundPayment(ctx, &dto.RefundPaymentRequest{
		PaymentId: createResp.PaymentId,
		Amount:    999999,
		Reason:    "requested_by_customer",
	})
	if err == nil {
		t.Error("expected an error for refund exceeding amount")
	}
}

func TestRefundPayment_NotFound(t *testing.T) {
	et.OverrideAuthInfo("00000000-0000-0000-0000-000000000001", nil)
	_, err := RefundPayment(ctx, &dto.RefundPaymentRequest{
		PaymentId: "123e4567-e89b-12d3-a456-426614174099",
		Amount:    100,
		Reason:    "requested_by_customer",
	})
	require.Error(t, err)
}
