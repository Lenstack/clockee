package events

import (
	"time"

	"github.com/google/uuid"
)

// =============================================================================
// AUTHENTICATION EVENT PAYLOADS - Versioned for forward compatibility
// =============================================================================

// UserCreatedPayload is published when a new user registers
type UserCreatedPayload struct {
	Version   int    `json:"version"`
	UserID    string `json:"user_id"`
	Email     string `json:"email"`
	Name      string `json:"name"`
	CreatedAt string `json:"created_at"`
}

// UserUpdatedPayload is published when user profile changes
type UserUpdatedPayload struct {
	Version   int    `json:"version"`
	UserID    string `json:"user_id"`
	Email     string `json:"email,omitempty"`
	Name      string `json:"name,omitempty"`
	UpdatedAt string `json:"updated_at"`
}

// UserDeletedPayload is published when a user is deleted
type UserDeletedPayload struct {
	Version int    `json:"version"`
	UserID  string `json:"user_id"`
}

// UserLoggedInPayload is published on successful login
type UserLoggedInPayload struct {
	Version   int    `json:"version"`
	UserID    string `json:"user_id"`
	SessionID string `json:"session_id"`
	IPAddress string `json:"ip_address,omitempty"`
}

// UserLoggedOutPayload is published on logout
type UserLoggedOutPayload struct {
	Version   int    `json:"version"`
	UserID    string `json:"user_id"`
	SessionID string `json:"session_id,omitempty"`
}

// SwitchActiveOrganizationPayload is published when user switches org
type SwitchActiveOrganizationPayload struct {
	Version        int    `json:"version"`
	UserID         string `json:"user_id"`
	OrganizationID string `json:"organization_id"`
	PreviousOrgID  string `json:"previous_org_id,omitempty"`
	SessionID      string `json:"session_id"`
}

// =============================================================================
// AUTHENTICATION EVENT - Single topic, discriminated union
// =============================================================================

// AuthenticationEvent is published to AuthenticationEventTopic.
// EventType (in BaseEvent) determines which payload field is populated.
type AuthenticationEvent struct {
	BaseEvent

	UserCreated              *UserCreatedPayload              `json:"user_created,omitempty"`
	UserUpdated              *UserUpdatedPayload              `json:"user_updated,omitempty"`
	UserDeleted              *UserDeletedPayload              `json:"user_deleted,omitempty"`
	UserLoggedIn             *UserLoggedInPayload             `json:"user_logged_in,omitempty"`
	UserLoggedOut            *UserLoggedOutPayload            `json:"user_logged_out,omitempty"`
	SwitchActiveOrganization *SwitchActiveOrganizationPayload `json:"switch_active_organization,omitempty"`
}

// =============================================================================
// CONVENIENCE CONSTRUCTORS
// =============================================================================

// NewUserCreated creates a user.created event
func NewUserCreated(userID, email, name string) *AuthenticationEvent {
	return &AuthenticationEvent{
		BaseEvent: NewBase(EventUserCreated, "", uuid.New().String(), nil),
		UserCreated: &UserCreatedPayload{
			Version:   1,
			UserID:    userID,
			Email:     email,
			Name:      name,
			CreatedAt: time.Now().UTC().Format(time.RFC3339),
		},
	}
}

// NewUserUpdated creates a user.updated event
func NewUserUpdated(userID, email, name string) *AuthenticationEvent {
	return &AuthenticationEvent{
		BaseEvent: NewBase(EventUserUpdated, "", uuid.New().String(), nil),
		UserUpdated: &UserUpdatedPayload{
			Version:   1,
			UserID:    userID,
			Email:     email,
			Name:      name,
			UpdatedAt: time.Now().UTC().Format(time.RFC3339),
		},
	}
}

// NewUserDeleted creates a user.deleted event
func NewUserDeleted(userID string) *AuthenticationEvent {
	return &AuthenticationEvent{
		BaseEvent:   NewBase(EventUserDeleted, "", uuid.New().String(), nil),
		UserDeleted: &UserDeletedPayload{Version: 1, UserID: userID},
	}
}

// NewUserLoggedIn creates a user.logged_in event
func NewUserLoggedIn(userID, sessionID, ipAddress string) *AuthenticationEvent {
	return &AuthenticationEvent{
		BaseEvent: NewBase(EventUserLoggedIn, "", uuid.New().String(), nil),
		UserLoggedIn: &UserLoggedInPayload{
			Version:   1,
			UserID:    userID,
			SessionID: sessionID,
			IPAddress: ipAddress,
		},
	}
}

// NewUserLoggedOut creates a user.logged_out event
func NewUserLoggedOut(userID, sessionID string) *AuthenticationEvent {
	return &AuthenticationEvent{
		BaseEvent:     NewBase(EventUserLoggedOut, "", uuid.New().String(), nil),
		UserLoggedOut: &UserLoggedOutPayload{Version: 1, UserID: userID, SessionID: sessionID},
	}
}

// NewSwitchActiveOrganization creates a switch_active_organization event
func NewSwitchActiveOrganization(userID, orgID, previousOrgID, sessionID string) *AuthenticationEvent {
	return &AuthenticationEvent{
		BaseEvent: NewBase(EventSwitchActiveOrganization, orgID, uuid.New().String(), nil),
		SwitchActiveOrganization: &SwitchActiveOrganizationPayload{
			Version:        1,
			UserID:         userID,
			OrganizationID: orgID,
			PreviousOrgID:  previousOrgID,
			SessionID:      sessionID,
		},
	}
}
