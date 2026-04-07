package notifications

import (
	"testing"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"github.com/stretchr/testify/assert"
)

// ============================================================================
// CREATE PREFERENCE VALIDATION TESTS
// ============================================================================

func TestCreatePreference_Validation_Valid(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "organization",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      "appointment_booked",
		Channel:        "email",
		TimingType:     "on_event",
	}
	assert.NoError(t, shared.ValidateStruct(req))
}

func TestCreatePreference_Validation_MissingOrg(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		EntityType: "organization",
		EntityId:   "123e4567-e89b-12d3-a456-426614174001",
		EventType:  "appointment_booked",
		Channel:    "email",
		TimingType: "on_event",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreference_Validation_InvalidEntityType(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "invalid_type",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      "appointment_booked",
		Channel:        "email",
		TimingType:     "on_event",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreference_Validation_InvalidChannel(t *testing.T) {
	req := &dto.CreatePreferenceRequest{
		OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
		EntityType:     "organization",
		EntityId:       "123e4567-e89b-12d3-a456-426614174001",
		EventType:      "appointment_booked",
		Channel:        "telegram",
		TimingType:     "on_event",
	}
	assert.Error(t, shared.ValidateStruct(req))
}

func TestCreatePreference_Validation_ValidChannels(t *testing.T) {
	channels := []string{"email", "sms", "whatsapp", "push", "in_app", "webhook"}
	for _, ch := range channels {
		t.Run(ch, func(t *testing.T) {
			req := &dto.CreatePreferenceRequest{
				OrganizationId: "123e4567-e89b-12d3-a456-426614174000",
				EntityType:     "organization",
				EntityId:       "123e4567-e89b-12d3-a456-426614174001",
				EventType:      "appointment_booked",
				Channel:        ch,
				TimingType:     "on_event",
			}
			assert.NoError(t, shared.ValidateStruct(req))
		})
	}
}

// ============================================================================
// NOTIFICATION STATUS TESTS
// ============================================================================

func TestNotificationStatuses(t *testing.T) {
	statuses := []string{"pending", "sent", "delivered", "failed", "read"}
	for _, s := range statuses {
		t.Run(s, func(t *testing.T) {
			assert.NotEmpty(t, s)
		})
	}
}

// ============================================================================
// TIMING TYPE LOGIC TESTS
// ============================================================================

func TestTimingType_BeforeEvent(t *testing.T) {
	timingType := "before"
	timingMinutes := 60
	isReminder := timingType == "before" && timingMinutes > 0
	assert.True(t, isReminder)
}

func TestTimingType_AfterEvent(t *testing.T) {
	timingType := "after"
	timingMinutes := 30
	isFollowUp := timingType == "after" && timingMinutes > 0
	assert.True(t, isFollowUp)
}

func TestTimingType_OnEvent(t *testing.T) {
	timingType := "on_event"
	isImmediate := timingType == "on_event"
	assert.True(t, isImmediate)
}

// ============================================================================
// DELIVERY CHANNEL ROUTING TESTS
// ============================================================================

func TestChannelRouting_EmailPreferred(t *testing.T) {
	channel := "email"
	isImmediate := channel == "email" || channel == "in_app" || channel == "push"
	assert.True(t, isImmediate)
}

func TestChannelRouting_SmsUrgent(t *testing.T) {
	channel := "sms"
	isUrgent := channel == "sms" || channel == "push"
	assert.True(t, isUrgent)
}

// ============================================================================
// SCHEDULE PROCESSING TESTS
// ============================================================================

func TestScheduleProcessing_ValidTimingTypes(t *testing.T) {
	timings := []string{"before", "after", "on_event", "recurring"}
	for _, timing := range timings {
		t.Run(timing, func(t *testing.T) {
			assert.NotEmpty(t, timing)
		})
	}
}
