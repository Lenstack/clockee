package events

import (
	"time"

	"github.com/google/uuid"
)

// =============================================================================
// AUTH EVENT PAYLOADS - Versioned for forward compatibility
// =============================================================================

// UserCreatedPayload is published when a new user registers
// Version: 1.0
type UserCreatedPayload struct {
	// Version of the payload schema (increment on breaking changes)
	Version int `json:"version"`

	UserID    string `json:"user_id"`
	Email     string `json:"email"`
	Name      string `json:"name"`
	CreatedAt string `json:"created_at"`
}

// UserUpdatedPayload is published when user profile changes
// Version: 1.0
type UserUpdatedPayload struct {
	Version   int    `json:"version"`
	UserID    string `json:"user_id"`
	Email     string `json:"email,omitempty"`
	Name      string `json:"name,omitempty"`
	UpdatedAt string `json:"updated_at"`
}

// UserDeletedPayload is published when a user is deleted
// Version: 1.0
type UserDeletedPayload struct {
	Version int    `json:"version"`
	UserID  string `json:"user_id"`
}

// UserLoggedInPayload is published on successful login
// Version: 1.0
type UserLoggedInPayload struct {
	Version   int    `json:"version"`
	UserID    string `json:"user_id"`
	SessionID string `json:"session_id"`
	IPAddress string `json:"ip_address,omitempty"`
}

// UserLoggedOutPayload is published on logout
// Version: 1.0
type UserLoggedOutPayload struct {
	Version   int    `json:"version"`
	UserID    string `json:"user_id"`
	SessionID string `json:"session_id,omitempty"`
}

// SwitchActiveOrganizationPayload is published when user switches org
// Version: 1.0
type SwitchActiveOrganizationPayload struct {
	Version        int    `json:"version"`
	UserID         string `json:"user_id"`
	OrganizationID string `json:"organization_id"`
	PreviousOrgID  string `json:"previous_org_id,omitempty"`
	SessionID      string `json:"session_id"`
}

// AuthEvent wraps all auth events
// Uses discriminated union pattern - only one payload should be non-nil
type AuthEvent struct {
	BaseEvent
	*UserCreatedPayload
	*UserUpdatedPayload
	*UserDeletedPayload
	*UserLoggedInPayload
	*UserLoggedOutPayload
	*SwitchActiveOrganizationPayload
}

// NewUserCreated constructs a UserCreatedEvent with proper initialization
func NewUserCreated(orgID, correlationID string, p UserCreatedPayload) *AuthEvent {
	p.Version = 1 // Ensure version is set
	return &AuthEvent{
		BaseEvent:          NewBase(EventUserCreated, orgID, correlationID, nil),
		UserCreatedPayload: &p,
	}
}

// NewUserUpdated constructs a UserUpdatedEvent
func NewUserUpdated(orgID, correlationID string, p UserUpdatedPayload) *AuthEvent {
	p.Version = 1
	return &AuthEvent{
		BaseEvent:          NewBase(EventUserUpdated, orgID, correlationID, nil),
		UserUpdatedPayload: &p,
	}
}

// NewUserDeleted constructs a UserDeletedEvent
func NewUserDeleted(orgID, correlationID string, p UserDeletedPayload) *AuthEvent {
	p.Version = 1
	return &AuthEvent{
		BaseEvent:          NewBase(EventUserDeleted, orgID, correlationID, nil),
		UserDeletedPayload: &p,
	}
}

// NewUserLoggedIn constructs a UserLoggedInEvent
func NewUserLoggedIn(orgID, correlationID string, p UserLoggedInPayload) *AuthEvent {
	p.Version = 1
	return &AuthEvent{
		BaseEvent:           NewBase(EventUserLoggedIn, orgID, correlationID, nil),
		UserLoggedInPayload: &p,
	}
}

// NewUserLoggedOut constructs a UserLoggedOutEvent
func NewUserLoggedOut(orgID, correlationID string, p UserLoggedOutPayload) *AuthEvent {
	p.Version = 1
	return &AuthEvent{
		BaseEvent:            NewBase(EventUserLoggedOut, orgID, correlationID, nil),
		UserLoggedOutPayload: &p,
	}
}

// NewSwitchActiveOrganization constructs a SwitchActiveOrganizationEvent
func NewSwitchActiveOrganization(orgID, correlationID string, p SwitchActiveOrganizationPayload) *AuthEvent {
	p.Version = 1
	return &AuthEvent{
		BaseEvent:                       NewBase(EventSwitchActiveOrganization, orgID, correlationID, nil),
		SwitchActiveOrganizationPayload: &p,
	}
}

// =============================================================================
// PUBLISH FUNCTIONS
// Note: These are helper constructors that return the event.
// Actual publishing to topics happens in the service code to avoid import cycles.
// Service code should call: topics.UserEventTopic.Publish(ctx, events.NewUserCreated(...))
// =============================================================================

// PublishUserCreated is a convenience constructor for user.created events
// Usage in authentication service:
//
//	event := events.PublishUserCreated(userID, email, name)
//	topics.UserEventTopic.Publish(ctx, event)
func PublishUserCreated(userID, email, name string) *AuthEvent {
	return NewUserCreated("", uuid.NewString(), UserCreatedPayload{
		Version:   1,
		UserID:    userID,
		Email:     email,
		Name:      name,
		CreatedAt: time.Now().UTC().Format(time.RFC3339),
	})
}

// PublishUserUpdated is a convenience constructor for user.updated events
func PublishUserUpdated(userID, email, name string) *AuthEvent {
	return NewUserUpdated("", uuid.NewString(), UserUpdatedPayload{
		Version:   1,
		UserID:    userID,
		Email:     email,
		Name:      name,
		UpdatedAt: time.Now().UTC().Format(time.RFC3339),
	})
}

// PublishUserDeleted is a convenience constructor for user.deleted events
func PublishUserDeleted(userID string) *AuthEvent {
	return NewUserDeleted("", uuid.NewString(), UserDeletedPayload{
		Version: 1,
		UserID:  userID,
	})
}

// PublishUserLoggedIn is a convenience constructor for user.logged_in events
func PublishUserLoggedIn(userID, sessionID, ipAddress string) *AuthEvent {
	return NewUserLoggedIn("", uuid.NewString(), UserLoggedInPayload{
		Version:   1,
		UserID:    userID,
		SessionID: sessionID,
		IPAddress: ipAddress,
	})
}

// PublishUserLoggedOut is a convenience constructor for user.logged_out events
func PublishUserLoggedOut(userID, sessionID string) *AuthEvent {
	return NewUserLoggedOut("", uuid.NewString(), UserLoggedOutPayload{
		Version:   1,
		UserID:    userID,
		SessionID: sessionID,
	})
}

// PublishActiveOrganizationChanged is a convenience constructor for switch_active_organization events
func PublishActiveOrganizationChanged(userID, orgID, previousOrgID, sessionID string) *AuthEvent {
	return NewSwitchActiveOrganization(orgID, uuid.NewString(), SwitchActiveOrganizationPayload{
		Version:        1,
		UserID:         userID,
		OrganizationID: orgID,
		PreviousOrgID:  previousOrgID,
		SessionID:      sessionID,
	})
}
