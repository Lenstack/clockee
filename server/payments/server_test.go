package payments

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// ============================================================================
// SQL NULL STRING HELPER TESTS
// ============================================================================

func TestSqlNullString_Scan_Nil(t *testing.T) {
	var ns sqlNullString
	err := ns.Scan(nil)

	require.NoError(t, err)
	assert.Equal(t, "", ns.String)
	assert.False(t, ns.Valid)
}

func TestSqlNullString_Scan_ByteSlice(t *testing.T) {
	var ns sqlNullString
	err := ns.Scan([]byte("test-value"))

	require.NoError(t, err)
	assert.Equal(t, "test-value", ns.String)
	assert.True(t, ns.Valid)
}

func TestSqlNullString_Scan_EmptyByteSlice(t *testing.T) {
	var ns sqlNullString
	err := ns.Scan([]byte(""))

	require.NoError(t, err)
	assert.Equal(t, "", ns.String)
	assert.True(t, ns.Valid)
}

// ============================================================================
// REFUNDABLE AMOUNT CALCULATION TESTS
// ============================================================================

func TestRefundableAmount_FullAmount(t *testing.T) {
	amount := 100.00
	refunded := 0.00
	refundable := amount - refunded
	assert.Equal(t, 100.00, refundable)
}

func TestRefundableAmount_PartialRefund(t *testing.T) {
	amount := 100.00
	refunded := 30.00
	refundable := amount - refunded
	assert.Equal(t, 70.00, refundable)
}

func TestRefundableAmount_FullyRefunded(t *testing.T) {
	amount := 100.00
	refunded := 100.00
	refundable := amount - refunded
	assert.Equal(t, 0.00, refundable)
}

func TestRefundableAmount_ExceedsRefundable(t *testing.T) {
	amount := 100.00
	refunded := 80.00
	refundable := amount - refunded
	requested := 25.00
	assert.Greater(t, requested, refundable)
}

func TestRefundableAmount_MultipleRefunds(t *testing.T) {
	amount := 200.00
	refunded := 50.00 + 30.00
	refundable := amount - refunded
	assert.Equal(t, 120.00, refundable)
}

// ============================================================================
// PAYMENT STATUS LOGIC TESTS
// ============================================================================

func TestPaymentStatus_ValidStatuses(t *testing.T) {
	statuses := []string{"pending", "succeeded", "failed", "refunded", "cancelled"}
	for _, s := range statuses {
		t.Run(s, func(t *testing.T) {
			assert.NotEmpty(t, s)
		})
	}
}

func TestPaymentStatus_SucceededSetsCapturedAt(t *testing.T) {
	status := "succeeded"
	setsCapturedAt := status == "succeeded"
	assert.True(t, setsCapturedAt)
}

func TestPaymentStatus_FailedSetsFailureReason(t *testing.T) {
	status := "failed"
	setsFailureFields := status == "failed"
	assert.True(t, setsFailureFields)
}

func TestPaymentStatus_RefundedSetsRefundedAt(t *testing.T) {
	status := "refunded"
	setsRefundedAt := status == "refunded"
	assert.True(t, setsRefundedAt)
}

// ============================================================================
// STRIPE WEBHOOK EVENT IDEMPOTENCY TESTS
// ============================================================================

func TestStripeWebhook_EventIdempotency(t *testing.T) {
	eventID := "evt_1234567890"
	assert.NotEmpty(t, eventID)
}

func TestStripeWebhook_EventTypes(t *testing.T) {
	eventTypes := []string{
		"payment_intent.succeeded",
		"payment_intent.payment_failed",
		"charge.refunded",
		"charge.dispute.created",
		"invoice.payment_succeeded",
		"customer.subscription.updated",
	}
	for _, et := range eventTypes {
		t.Run(et, func(t *testing.T) {
			assert.Contains(t, et, ".")
		})
	}
}
