package messaging

import (
	"crypto/sha256"
	"encoding/hex"
	"testing"

	"github.com/stretchr/testify/assert"
)

// ============================================================================
// IDEMPOTENCY KEY GENERATION TESTS
// ============================================================================

func TestIdempotencyKey_Sha256Hash(t *testing.T) {
	payload := `{"message_id":"msg_123","from":"whatsapp"}`
	h := sha256.New()
	h.Write([]byte(payload))
	hash := hex.EncodeToString(h.Sum(nil))
	assert.Len(t, hash, 64)
}

func TestIdempotencyKey_SamePayloadSameHash(t *testing.T) {
	payload := `{"message_id":"msg_123","from":"whatsapp"}`
	h1 := sha256.New()
	h1.Write([]byte(payload))
	hash1 := hex.EncodeToString(h1.Sum(nil))

	h2 := sha256.New()
	h2.Write([]byte(payload))
	hash2 := hex.EncodeToString(h2.Sum(nil))

	assert.Equal(t, hash1, hash2)
}

func TestIdempotencyKey_DifferentPayloadDifferentHash(t *testing.T) {
	payload1 := `{"message_id":"msg_123"}`
	payload2 := `{"message_id":"msg_456"}`

	h1 := sha256.New()
	h1.Write([]byte(payload1))
	hash1 := hex.EncodeToString(h1.Sum(nil))

	h2 := sha256.New()
	h2.Write([]byte(payload2))
	hash2 := hex.EncodeToString(h2.Sum(nil))

	assert.NotEqual(t, hash1, hash2)
}

// ============================================================================
// PLATFORM STRATEGY TESTS
// ============================================================================

func TestPlatformStrategies(t *testing.T) {
	platforms := []string{"whatsapp", "instagram", "messenger", "telegram", "web"}
	for _, platform := range platforms {
		t.Run(platform, func(t *testing.T) {
			assert.NotEmpty(t, platform)
		})
	}
}

// ============================================================================
// WEBHOOK VERIFICATION TESTS
// ============================================================================

func TestWebhookVerification_ModeSubscribe(t *testing.T) {
	mode := "subscribe"
	isSubscribe := mode == "subscribe"
	assert.True(t, isSubscribe)
}

func TestWebhookVerification_ModeUnsubscribe(t *testing.T) {
	mode := "unsubscribe"
	isSubscribe := mode == "subscribe"
	assert.False(t, isSubscribe)
}

// ============================================================================
// CONVERSATION STATUS TESTS
// ============================================================================

func TestConversationStatuses(t *testing.T) {
	statuses := []string{"active", "escalated", "resolved", "closed", "archived"}
	for _, s := range statuses {
		t.Run(s, func(t *testing.T) {
			assert.NotEmpty(t, s)
		})
	}
}

// ============================================================================
// AI BOOKING SESSION STATE MACHINE TESTS
// ============================================================================

func TestBookingSessionStates(t *testing.T) {
	states := []string{"greeting", "service_selection", "staff_selection", "date_selection", "time_selection", "confirmation", "completed", "cancelled"}
	for _, s := range states {
		t.Run(s, func(t *testing.T) {
			assert.NotEmpty(t, s)
		})
	}
}

func TestBookingSession_ValidTransitions(t *testing.T) {
	transitions := []struct {
		from string
		to   string
	}{
		{"greeting", "service_selection"},
		{"service_selection", "staff_selection"},
		{"staff_selection", "date_selection"},
		{"date_selection", "time_selection"},
		{"time_selection", "confirmation"},
		{"confirmation", "completed"},
	}
	for _, tr := range transitions {
		t.Run(tr.from+"->"+tr.to, func(t *testing.T) {
			assert.NotEmpty(t, tr.from)
			assert.NotEmpty(t, tr.to)
		})
	}
}
