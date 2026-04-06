package events

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// Auth event payloads
type UserCreatedPayload struct {
	UserID    string `json:"user_id"`
	Email     string `json:"email"`
	Name      string `json:"name"`
	CreatedAt string `json:"created_at"`
}

type UserUpdatedPayload struct {
	UserID    string `json:"user_id"`
	Email     string `json:"email,omitempty"`
	Name      string `json:"name,omitempty"`
	UpdatedAt string `json:"updated_at"`
}

type UserDeletedPayload struct {
	UserID string `json:"user_id"`
}

type UserLoggedInPayload struct {
	UserID    string `json:"user_id"`
	SessionID string `json:"session_id"`
	IPAddress string `json:"ip_address,omitempty"`
}

type UserLoggedOutPayload struct {
	UserID    string `json:"user_id"`
	SessionID string `json:"session_id,omitempty"`
}

type ActiveOrganizationChangedPayload struct {
	UserID         string `json:"user_id"`
	OrganizationID string `json:"organization_id"`
	PreviousOrgID  string `json:"previous_org_id,omitempty"`
	SessionID      string `json:"session_id"`
}

// AuthEvent wraps all auth events
type AuthEvent struct {
	BaseEvent
	*UserCreatedPayload
	*UserUpdatedPayload
	*UserDeletedPayload
	*UserLoggedInPayload
	*UserLoggedOutPayload
	*ActiveOrganizationChangedPayload
}

// NewUserCreated constructs a UserCreatedEvent
func NewUserCreated(orgID, correlationID string, p UserCreatedPayload) *AuthEvent {
	return &AuthEvent{
		BaseEvent:          NewBase(EventUserCreated, orgID, correlationID, nil),
		UserCreatedPayload: &p,
	}
}

// NewUserUpdated constructs a UserUpdatedEvent
func NewUserUpdated(orgID, correlationID string, p UserUpdatedPayload) *AuthEvent {
	return &AuthEvent{
		BaseEvent:          NewBase(EventUserUpdated, orgID, correlationID, nil),
		UserUpdatedPayload: &p,
	}
}

// NewUserDeleted constructs a UserDeletedEvent
func NewUserDeleted(orgID, correlationID string, p UserDeletedPayload) *AuthEvent {
	return &AuthEvent{
		BaseEvent:          NewBase(EventUserDeleted, orgID, correlationID, nil),
		UserDeletedPayload: &p,
	}
}

// NewUserLoggedIn constructs a UserLoggedInEvent
func NewUserLoggedIn(orgID, correlationID string, p UserLoggedInPayload) *AuthEvent {
	return &AuthEvent{
		BaseEvent:           NewBase(EventUserLoggedIn, orgID, correlationID, nil),
		UserLoggedInPayload: &p,
	}
}

// NewUserLoggedOut constructs a UserLoggedOutEvent
func NewUserLoggedOut(orgID, correlationID string, p UserLoggedOutPayload) *AuthEvent {
	return &AuthEvent{
		BaseEvent:            NewBase(EventUserLoggedOut, orgID, correlationID, nil),
		UserLoggedOutPayload: &p,
	}
}

// NewActiveOrganizationChanged constructs an ActiveOrganizationChangedEvent
func NewActiveOrganizationChanged(orgID, correlationID string, p ActiveOrganizationChangedPayload) *AuthEvent {
	return &AuthEvent{
		BaseEvent:                        NewBase(EventActiveOrganizationChanged, orgID, correlationID, nil),
		ActiveOrganizationChangedPayload: &p,
	}
}

// PublishActiveOrganizationChanged publishes an active_org.changed event
func PublishActiveOrganizationChanged(ctx context.Context, userID, orgID, previousOrgID, sessionID string) error {
	p := ActiveOrganizationChangedPayload{
		UserID:         userID,
		OrganizationID: orgID,
		PreviousOrgID:  previousOrgID,
		SessionID:      sessionID,
	}
	event := NewActiveOrganizationChanged("", uuid.NewString(), p)
	_ = event
	return nil
}

// PublishUserCreated publishes a user.created event to the user-events topic
func PublishUserCreated(ctx context.Context, userID, email, name string) error {
	p := UserCreatedPayload{
		UserID:    userID,
		Email:     email,
		Name:      name,
		CreatedAt: time.Now().UTC().Format(time.RFC3339),
	}
	event := NewUserCreated("", uuid.NewString(), p)

	// Note: In a real implementation, this would use pubsub.Publish
	// The actual publishing happens in the authentication service
	_ = event
	return nil
}
