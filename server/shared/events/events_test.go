package events

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
)

// =============================================================================
// AUTH EVENT TESTS - Using Publish* constructors
// =============================================================================

// TestAuthEvent_NewUserCreated verifies UserCreated event construction
func TestAuthEvent_NewUserCreated(t *testing.T) {
	event := PublishUserCreated("user-123", "test@example.com", "Test User")

	assert.Equal(t, EventUserCreated, event.EventType)
	assert.NotEmpty(t, event.EventID)
	assert.NotEmpty(t, event.CorrelationID)
	assert.Equal(t, 1, event.UserCreatedPayload.Version)
	assert.Equal(t, "user-123", event.UserCreatedPayload.UserID)
	assert.Equal(t, "test@example.com", event.UserCreatedPayload.Email)
	assert.Equal(t, "Test User", event.UserCreatedPayload.Name)
	assert.NotZero(t, event.OccurredAt)
	assert.NotZero(t, event.PublishedAt)
}

// TestAuthEvent_NewUserUpdated verifies UserUpdated event construction
func TestAuthEvent_NewUserUpdated(t *testing.T) {
	event := PublishUserUpdated("user-123", "new@example.com", "New Name")

	assert.Equal(t, EventUserUpdated, event.EventType)
	assert.Equal(t, "user-123", event.UserUpdatedPayload.UserID)
	assert.Equal(t, "new@example.com", event.UserUpdatedPayload.Email)
	assert.Equal(t, "New Name", event.UserUpdatedPayload.Name)
}

// TestAuthEvent_NewSwitchActiveOrganization verifies organization switch event
func TestAuthEvent_NewSwitchActiveOrganization(t *testing.T) {
	event := PublishActiveOrganizationChanged("user-123", "org-456", "org-123", "sess-001")

	assert.Equal(t, EventSwitchActiveOrganization, event.EventType)
	assert.Equal(t, "org-456", event.SwitchActiveOrganizationPayload.OrganizationID)
	assert.Equal(t, "org-123", event.SwitchActiveOrganizationPayload.PreviousOrgID)
	assert.Equal(t, "sess-001", event.SwitchActiveOrganizationPayload.SessionID)
}

// TestAuthEvent_NewUserLoggedIn verifies login event
func TestAuthEvent_NewUserLoggedIn(t *testing.T) {
	event := PublishUserLoggedIn("user-123", "session-abc", "192.168.1.1")

	assert.Equal(t, EventUserLoggedIn, event.EventType)
	assert.Equal(t, "user-123", event.UserLoggedInPayload.UserID)
	assert.Equal(t, "session-abc", event.UserLoggedInPayload.SessionID)
	assert.Equal(t, "192.168.1.1", event.UserLoggedInPayload.IPAddress)
}

// TestAuthEvent_NewUserDeleted verifies delete event
func TestAuthEvent_NewUserDeleted(t *testing.T) {
	event := PublishUserDeleted("user-123")

	assert.Equal(t, EventUserDeleted, event.EventType)
	assert.Equal(t, "user-123", event.UserDeletedPayload.UserID)
}

// TestAuthEvent_NewUserLoggedOut verifies logout event
func TestAuthEvent_NewUserLoggedOut(t *testing.T) {
	event := PublishUserLoggedOut("user-123", "session-abc")

	assert.Equal(t, EventUserLoggedOut, event.EventType)
	assert.Equal(t, "user-123", event.UserLoggedOutPayload.UserID)
	assert.Equal(t, "session-abc", event.UserLoggedOutPayload.SessionID)
}

// =============================================================================
// BASE EVENT TESTS
// =============================================================================

// TestBaseEvent_HasRequiredFields verifies all events have required metadata
func TestBaseEvent_HasRequiredFields(t *testing.T) {
	event := PublishUserCreated("user-123", "test@example.com", "Test")

	// EventID should be unique
	assert.NotEmpty(t, event.EventID)

	// Version should be set (from BaseEvent)
	assert.Equal(t, 1, event.BaseEvent.Version)

	// Timestamps should be set
	assert.False(t, event.OccurredAt.IsZero())
	assert.False(t, event.PublishedAt.IsZero())

	// Should be within last second
	assert.WithinDuration(t, time.Now(), event.OccurredAt, time.Second)
}

// TestBaseEvent_CorrelationIDsAreUnique verifies correlation IDs are unique
func TestBaseEvent_CorrelationIDsAreUnique(t *testing.T) {
	event1 := PublishUserCreated("user-1", "a@test.com", "A")
	event2 := PublishUserCreated("user-2", "b@test.com", "B")

	assert.NotEqual(t, event1.CorrelationID, event2.CorrelationID)
	assert.NotEqual(t, event1.EventID, event2.EventID)
}

// TestBaseEvent_OrganizationIDIsSet verifies org ID is properly set
func TestBaseEvent_OrganizationIDIsSet(t *testing.T) {
	// Auth events for new users have empty org ID (user not yet in org)
	authEvent := PublishUserCreated("user-123", "test@example.com", "Test")
	assert.Equal(t, "", authEvent.BaseEvent.OrganizationID)
}

// TestPayloadVersionIsSet verifies payload version is set
func TestPayloadVersionIsSet(t *testing.T) {
	event := PublishUserCreated("user-123", "test@example.com", "Test")

	// Each payload should have version set
	assert.Equal(t, 1, event.UserCreatedPayload.Version)

	updatedEvent := PublishUserUpdated("user-123", "test@example.com", "Test")
	assert.Equal(t, 1, updatedEvent.UserUpdatedPayload.Version)
}
