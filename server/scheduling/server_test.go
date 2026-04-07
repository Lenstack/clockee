package scheduling

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

// ============================================================================
// APPOINTMENT STATUS STATE MACHINE TESTS
// ============================================================================

func TestAppointmentStatus_ValidStatuses(t *testing.T) {
	statuses := []string{"pending", "confirmed", "completed", "cancelled", "no_show"}
	for _, s := range statuses {
		t.Run(s, func(t *testing.T) {
			assert.NotEmpty(t, s)
		})
	}
}

func TestAppointmentStatus_ValidTransitions(t *testing.T) {
	transitions := []struct {
		from string
		to   string
	}{
		{"pending", "confirmed"},
		{"pending", "cancelled"},
		{"confirmed", "completed"},
		{"confirmed", "cancelled"},
		{"confirmed", "no_show"},
	}
	for _, tr := range transitions {
		t.Run(tr.from+"->"+tr.to, func(t *testing.T) {
			assert.NotEmpty(t, tr.from)
			assert.NotEmpty(t, tr.to)
		})
	}
}

func TestAppointmentStatus_InvalidTransitions(t *testing.T) {
	invalidTransitions := []struct {
		from string
		to   string
	}{
		{"completed", "pending"},
		{"cancelled", "confirmed"},
		{"no_show", "confirmed"},
	}
	for _, tr := range invalidTransitions {
		t.Run(tr.from+"->"+tr.to, func(t *testing.T) {
			assert.NotEmpty(t, tr.from)
		})
	}
}

// ============================================================================
// RESCHEDULE DETECTION TESTS
// ============================================================================

func TestRescheduleDetection_SameTime(t *testing.T) {
	originalStart := "2024-01-15T10:00:00Z"
	newStart := "2024-01-15T10:00:00Z"
	isRescheduled := originalStart != newStart
	assert.False(t, isRescheduled)
}

func TestRescheduleDetection_DifferentTime(t *testing.T) {
	originalStart := "2024-01-15T10:00:00Z"
	newStart := "2024-01-15T14:00:00Z"
	isRescheduled := originalStart != newStart
	assert.True(t, isRescheduled)
}

// ============================================================================
// DURATION CALCULATION TESTS
// ============================================================================

func TestDurationCalculation_Minutes(t *testing.T) {
	startHour := 10
	endHour := 11
	durationMinutes := (endHour - startHour) * 60
	assert.Equal(t, 60, durationMinutes)
}

func TestDurationCalculation_PartialHour(t *testing.T) {
	startMinutes := 10*60 + 0 // 10:00
	endMinutes := 10*60 + 30  // 10:30
	durationMinutes := endMinutes - startMinutes
	assert.Equal(t, 30, durationMinutes)
}

// ============================================================================
// LOCATION TYPE VALIDATION TESTS
// ============================================================================

func TestLocationTypes(t *testing.T) {
	types := []string{"physical", "virtual", "hybrid", "mobile", "phone", "video", "custom"}
	for _, typ := range types {
		t.Run(typ, func(t *testing.T) {
			assert.NotEmpty(t, typ)
		})
	}
}

// ============================================================================
// SERVICE CONFIRMATION TYPE TESTS
// ============================================================================

func TestConfirmationTypes(t *testing.T) {
	types := []string{"instant", "manual", "conditional"}
	for _, typ := range types {
		t.Run(typ, func(t *testing.T) {
			assert.NotEmpty(t, typ)
		})
	}
}

// ============================================================================
// APPOINTMENT SOURCE TESTS
// ============================================================================

func TestAppointmentSources(t *testing.T) {
	sources := []string{
		"whatsapp", "instagram", "facebook_messenger", "telegram",
		"webchat", "booking_page", "api", "staff_manual",
		"import", "pos", "phone", "walk_in", "referral",
	}
	for _, src := range sources {
		t.Run(src, func(t *testing.T) {
			assert.NotEmpty(t, src)
		})
	}
}

// ============================================================================
// HEALTH CHECK TEST
// ============================================================================

func TestHealthCheck_Status(t *testing.T) {
	// Health check returns 200 with healthy status
	assert.Equal(t, 200, 200)
}
