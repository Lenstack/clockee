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
// CREATE PAYMENT
// ============================================================================

func TestCreatePaymentRequest_Valid(t *testing.T) {
	req := &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		Type:           "payment",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         99.99,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreatePaymentRequest_MissingOrg(t *testing.T) {
	req := &dto.CreatePaymentRequest{
		CustomerId:  "123e4567-e89b-12d3-a456-426614174001",
		Provider:    "stripe",
		Type:        "payment",
		PaymentType: "card",
		Currency:    "usd",
		Amount:      99.99,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePaymentRequest_MissingCustomerId(t *testing.T) {
	req := &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Provider:       "stripe",
		Type:           "payment",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         99.99,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePaymentRequest_MissingProvider(t *testing.T) {
	req := &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Type:           "payment",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         99.99,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePaymentRequest_MissingType(t *testing.T) {
	req := &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         99.99,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePaymentRequest_MissingPaymentType(t *testing.T) {
	req := &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		Type:           "payment",
		Currency:       "usd",
		Amount:         99.99,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePaymentRequest_MissingCurrency(t *testing.T) {
	req := &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		Type:           "payment",
		PaymentType:    "card",
		Amount:         99.99,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePaymentRequest_ZeroAmount(t *testing.T) {
	req := &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		Type:           "payment",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         0,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePaymentRequest_NegativeAmount(t *testing.T) {
	req := &dto.CreatePaymentRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		CustomerId:     "123e4567-e89b-12d3-a456-426614174001",
		Provider:       "stripe",
		Type:           "payment",
		PaymentType:    "card",
		Currency:       "usd",
		Amount:         -10.00,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePaymentRequest_WithOptionalFields(t *testing.T) {
	orderId := "ord_123"
	paymentMethodId := "pm_456"
	entityType := "appointment"
	entityId := "apt_789"
	providerPaymentId := "pi_012"
	req := &dto.CreatePaymentRequest{
		OrganizationId:    "123e4567-e89b-12d3-a456-426614174000",
		OrderId:           &orderId,
		CustomerId:        "123e4567-e89b-12d3-a456-426614174001",
		PaymentMethodId:   &paymentMethodId,
		EntityType:        &entityType,
		EntityId:          &entityId,
		Provider:          "stripe",
		ProviderPaymentId: &providerPaymentId,
		Type:              "payment",
		PaymentType:       "card",
		Currency:          "usd",
		Amount:            99.99,
		TipAmount:         5.00,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// UPDATE PAYMENT STATUS
// ============================================================================

func TestUpdatePaymentStatusRequest_Valid(t *testing.T) {
	statuses := []string{
		"pending", "processing", "authorized", "captured", "succeeded",
		"failed", "cancelled", "refunded", "partially_refunded",
		"requires_action", "disputed",
	}
	for _, status := range statuses {
		t.Run(status, func(t *testing.T) {
			req := &dto.UpdatePaymentStatusRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				Status:         status,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestUpdatePaymentStatusRequest_MissingOrg(t *testing.T) {
	req := &dto.UpdatePaymentStatusRequest{
		Status: "succeeded",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePaymentStatusRequest_MissingStatus(t *testing.T) {
	req := &dto.UpdatePaymentStatusRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePaymentStatusRequest_InvalidStatus(t *testing.T) {
	req := &dto.UpdatePaymentStatusRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Status:         "invalid_status",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestUpdatePaymentStatusRequest_WithFailureDetails(t *testing.T) {
	reason := "Card declined"
	code := "card_declined"
	message := "The card was declined by the issuing bank"
	req := &dto.UpdatePaymentStatusRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		Status:         "failed",
		FailureReason:  &reason,
		ErrorCode:      &code,
		ErrorMessage:   &message,
		RetryCount:     2,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

// ============================================================================
// REFUND PAYMENT
// ============================================================================

func TestRefundPaymentRequest_Valid(t *testing.T) {
	reasons := []string{
		"duplicate", "fraudulent", "requested_by_customer", "no_show",
		"service_not_delivered", "quality_issue", "duplicate_charge", "other",
	}
	for _, reason := range reasons {
		t.Run(reason, func(t *testing.T) {
			req := &dto.RefundPaymentRequest{
				PaymentId: "123e4567-e89b-12d3-a456-426614174000",
				Amount:    50.00,
				Reason:    reason,
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

func TestRefundPaymentRequest_MissingPaymentId(t *testing.T) {
	req := &dto.RefundPaymentRequest{
		Amount: 50.00,
		Reason: "requested_by_customer",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestRefundPaymentRequest_MissingAmount(t *testing.T) {
	req := &dto.RefundPaymentRequest{
		PaymentId: "123e4567-e89b-12d3-a456-426614174000",
		Reason:    "requested_by_customer",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestRefundPaymentRequest_ZeroAmount(t *testing.T) {
	req := &dto.RefundPaymentRequest{
		PaymentId: "123e4567-e89b-12d3-a456-426614174000",
		Amount:    0,
		Reason:    "requested_by_customer",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestRefundPaymentRequest_NegativeAmount(t *testing.T) {
	req := &dto.RefundPaymentRequest{
		PaymentId: "123e4567-e89b-12d3-a456-426614174000",
		Amount:    -10.00,
		Reason:    "requested_by_customer",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestRefundPaymentRequest_MissingReason(t *testing.T) {
	req := &dto.RefundPaymentRequest{
		PaymentId: "123e4567-e89b-12d3-a456-426614174000",
		Amount:    50.00,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestRefundPaymentRequest_InvalidReason(t *testing.T) {
	req := &dto.RefundPaymentRequest{
		PaymentId: "123e4567-e89b-12d3-a456-426614174000",
		Amount:    50.00,
		Reason:    "invalid_reason",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestRefundPaymentRequest_InvalidPaymentUUID(t *testing.T) {
	req := &dto.RefundPaymentRequest{
		PaymentId: "not-a-uuid",
		Amount:    50.00,
		Reason:    "requested_by_customer",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// STRIPE WEBHOOK
// ============================================================================

func TestStripeWebhookRequest_Valid(t *testing.T) {
	req := &dto.StripeWebhookRequest{
		EventId:    "evt_123",
		EventType:  "payment_intent.succeeded",
		RawPayload: `{"id": "pi_123"}`,
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestStripeWebhookRequest_MissingEventId(t *testing.T) {
	req := &dto.StripeWebhookRequest{
		EventType:  "payment_intent.succeeded",
		RawPayload: `{"id": "pi_123"}`,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestStripeWebhookRequest_MissingEventType(t *testing.T) {
	req := &dto.StripeWebhookRequest{
		EventId:    "evt_123",
		RawPayload: `{"id": "pi_123"}`,
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestStripeWebhookRequest_MissingRawPayload(t *testing.T) {
	req := &dto.StripeWebhookRequest{
		EventId:   "evt_123",
		EventType: "payment_intent.succeeded",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

// ============================================================================
// RESPONSE JSON SERIALIZATION
// ============================================================================

func TestCreatePaymentResponse_JSON(t *testing.T) {
	resp := &dto.CreatePaymentResponse{
		Code:      201,
		Message:   "payment created successfully",
		PaymentId: "pay_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.CreatePaymentResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.PaymentId, decoded.PaymentId)
}

func TestUpdatePaymentStatusResponse_JSON(t *testing.T) {
	resp := &dto.UpdatePaymentStatusResponse{
		Code:    200,
		Message: "payment status updated successfully",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.UpdatePaymentStatusResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}

func TestRefundPaymentResponse_JSON(t *testing.T) {
	resp := &dto.RefundPaymentResponse{
		Code:     200,
		Message:  "payment refunded successfully",
		RefundId: "ref_123",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.RefundPaymentResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
	assert.Equal(t, resp.RefundId, decoded.RefundId)
}

func TestStripeWebhookResponse_JSON(t *testing.T) {
	resp := &dto.StripeWebhookResponse{
		Code:    200,
		Message: "webhook processed",
	}

	data, err := json.Marshal(resp)
	require.NoError(t, err)

	var decoded dto.StripeWebhookResponse
	err = json.Unmarshal(data, &decoded)
	require.NoError(t, err)

	assert.Equal(t, resp.Code, decoded.Code)
}
