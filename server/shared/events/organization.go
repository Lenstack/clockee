package events

import (
	"github.com/google/uuid"
)

// =============================================================================
// ORGANIZATION EVENT PAYLOADS - Versioned for forward compatibility
// =============================================================================

// OrgCreatedPayload is published when a new organization is created
// Version: 1.0
type OrgCreatedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	Name           string `json:"name"`
	OwnerUserID    string `json:"owner_user_id"`
	Plan           string `json:"plan"`
}

// OrgUpdatedPayload is published when organization settings change
// Version: 1.0
type OrgUpdatedPayload struct {
	Version        int      `json:"version"`
	OrganizationID string   `json:"organization_id"`
	UpdatedFields  []string `json:"updated_fields,omitempty"`
}

// OrgDeletedPayload is published when an organization is deleted
// Version: 1.0
type OrgDeletedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
}

// MemberInvitedPayload is published when a member is invited
// Version: 1.0
type MemberInvitedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	InviteeEmail   string `json:"invitee_email"`
	Role           string `json:"role"`
	InvitedBy      string `json:"invited_by"`
}

// MemberJoinedPayload is published when a member joins (accepts invitation)
// Version: 1.0
type MemberJoinedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	UserID         string `json:"user_id"`
	Role           string `json:"role"`
}

// MemberUpdatedPayload is published when member role changes
// Version: 1.0
type MemberUpdatedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	UserID         string `json:"user_id"`
	OldRole        string `json:"old_role,omitempty"`
	NewRole        string `json:"new_role"`
}

// MemberRemovedPayload is published when a member is removed
// Version: 1.0
type MemberRemovedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	UserID         string `json:"user_id"`
	RemovedBy      string `json:"removed_by,omitempty"`
}

// InvitationSentPayload is published when invitation email is sent
// Version: 1.0
type InvitationSentPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	InvitationID   string `json:"invitation_id"`
	InviteeEmail   string `json:"invitee_email"`
	Role           string `json:"role"`
	InvitedBy      string `json:"invited_by"`
}

// InvitationAcceptedPayload is published when invitation is accepted
// Version: 1.0
type InvitationAcceptedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	InvitationID   string `json:"invitation_id"`
	UserID         string `json:"user_id"`
	Role           string `json:"role"`
}

// InvitationDeclinedPayload is published when invitation is declined
// Version: 1.0
type InvitationDeclinedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	InvitationID   string `json:"invitation_id"`
	UserID         string `json:"user_id"`
	DeclinedBy     string `json:"declined_by,omitempty"`
}

// OrgOnboardedPayload is published when an organization completes onboarding
// Version: 1.0
type OrgOnboardedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
}

// OrganizationEvent wraps all org events
// Uses discriminated union pattern - only one payload should be non-nil
type OrganizationEvent struct {
	BaseEvent
	*OrgCreatedPayload
	*OrgUpdatedPayload
	*OrgDeletedPayload
	*OrgOnboardedPayload
	*MemberInvitedPayload
	*MemberJoinedPayload
	*MemberUpdatedPayload
	*MemberRemovedPayload
	*InvitationSentPayload
	*InvitationAcceptedPayload
	*InvitationDeclinedPayload
}

// NewOrgCreated constructs an OrgCreatedEvent
func NewOrgCreated(correlationID string, p OrgCreatedPayload) *OrganizationEvent {
	p.Version = 1
	return &OrganizationEvent{
		BaseEvent:         NewBase(EventOrgCreated, p.OrganizationID, correlationID, nil),
		OrgCreatedPayload: &p,
	}
}

// NewOrgUpdated constructs an OrgUpdatedEvent
func NewOrgUpdated(orgID, correlationID string, p OrgUpdatedPayload) *OrganizationEvent {
	p.Version = 1
	return &OrganizationEvent{
		BaseEvent:         NewBase(EventOrgUpdated, orgID, correlationID, nil),
		OrgUpdatedPayload: &p,
	}
}

// NewOrgDeleted constructs an OrgDeletedEvent
func NewOrgDeleted(orgID, correlationID string, p OrgDeletedPayload) *OrganizationEvent {
	p.Version = 1
	return &OrganizationEvent{
		BaseEvent:         NewBase(EventOrgDeleted, orgID, correlationID, nil),
		OrgDeletedPayload: &p,
	}
}

// NewOrgOnboarded constructs an OrgOnboardedEvent
func NewOrgOnboarded(orgID, correlationID string) *OrganizationEvent {
	return &OrganizationEvent{
		BaseEvent: NewBase(EventOrgOnboarded, orgID, correlationID, nil),
		OrgOnboardedPayload: &OrgOnboardedPayload{
			Version:        1,
			OrganizationID: orgID,
		},
	}
}

// NewMemberInvited constructs a MemberInvitedEvent
func NewMemberInvited(orgID, correlationID string, p MemberInvitedPayload) *OrganizationEvent {
	p.Version = 1
	return &OrganizationEvent{
		BaseEvent:            NewBase(EventMemberInvited, orgID, correlationID, nil),
		MemberInvitedPayload: &p,
	}
}

// NewMemberJoined constructs a MemberJoinedEvent
func NewMemberJoined(orgID, correlationID string, p MemberJoinedPayload) *OrganizationEvent {
	p.Version = 1
	return &OrganizationEvent{
		BaseEvent:           NewBase(EventMemberJoined, orgID, correlationID, nil),
		MemberJoinedPayload: &p,
	}
}

// NewMemberUpdated constructs a MemberUpdatedEvent
func NewMemberUpdated(orgID, correlationID string, p MemberUpdatedPayload) *OrganizationEvent {
	p.Version = 1
	return &OrganizationEvent{
		BaseEvent:            NewBase(EventMemberUpdated, orgID, correlationID, nil),
		MemberUpdatedPayload: &p,
	}
}

// NewMemberRemoved constructs a MemberRemovedEvent
func NewMemberRemoved(orgID, correlationID string, p MemberRemovedPayload) *OrganizationEvent {
	p.Version = 1
	return &OrganizationEvent{
		BaseEvent:            NewBase(EventMemberRemoved, orgID, correlationID, nil),
		MemberRemovedPayload: &p,
	}
}

// NewInvitationSent constructs an InvitationSentEvent
func NewInvitationSent(orgID, correlationID string, p InvitationSentPayload) *OrganizationEvent {
	p.Version = 1
	return &OrganizationEvent{
		BaseEvent:             NewBase(EventInvitationSent, orgID, correlationID, nil),
		InvitationSentPayload: &p,
	}
}

// NewInvitationAccepted constructs an InvitationAcceptedEvent
func NewInvitationAccepted(orgID, correlationID string, p InvitationAcceptedPayload) *OrganizationEvent {
	p.Version = 1
	return &OrganizationEvent{
		BaseEvent:                 NewBase(EventInvitationAccepted, orgID, correlationID, nil),
		InvitationAcceptedPayload: &p,
	}
}

// NewInvitationDeclined constructs an InvitationDeclinedEvent
func NewInvitationDeclined(orgID, correlationID string, p InvitationDeclinedPayload) *OrganizationEvent {
	p.Version = 1
	return &OrganizationEvent{
		BaseEvent:                 NewBase(EventInvitationDeclined, orgID, correlationID, nil),
		InvitationDeclinedPayload: &p,
	}
}

// =============================================================================
// PUBLISH CONSTRUCTORS - These return events, not errors
// Actual publishing to topics happens in service code to avoid import cycles:
// Usage: topics.OrganizationEventTopic.Publish(ctx, events.NewOrgCreated(...))
// =============================================================================

// NewOrgCreatedEvent is a convenience constructor for organization.created events
func NewOrgCreatedEvent(orgID, name, ownerUserID, plan string) *OrganizationEvent {
	return NewOrgCreated(uuid.NewString(), OrgCreatedPayload{
		Version:        1,
		OrganizationID: orgID,
		Name:           name,
		OwnerUserID:    ownerUserID,
		Plan:           plan,
	})
}

// NewOrgUpdatedEvent is a convenience constructor for organization.updated events
func NewOrgUpdatedEvent(orgID string, updatedFields []string) *OrganizationEvent {
	return NewOrgUpdated(orgID, uuid.NewString(), OrgUpdatedPayload{
		Version:        1,
		OrganizationID: orgID,
		UpdatedFields:  updatedFields,
	})
}

// NewOrgDeletedEvent is a convenience constructor for organization.deleted events
func NewOrgDeletedEvent(orgID string) *OrganizationEvent {
	return NewOrgDeleted(orgID, uuid.NewString(), OrgDeletedPayload{
		Version:        1,
		OrganizationID: orgID,
	})
}

// NewMemberInvitedEvent is a convenience constructor for member.invited events
func NewMemberInvitedEvent(orgID, inviteeEmail, role, invitedBy string) *OrganizationEvent {
	return NewMemberInvited(orgID, uuid.NewString(), MemberInvitedPayload{
		Version:        1,
		OrganizationID: orgID,
		InviteeEmail:   inviteeEmail,
		Role:           role,
		InvitedBy:      invitedBy,
	})
}

// NewMemberJoinedEvent is a convenience constructor for member.joined events
func NewMemberJoinedEvent(orgID, userID, role string) *OrganizationEvent {
	return NewMemberJoined(orgID, uuid.NewString(), MemberJoinedPayload{
		Version:        1,
		OrganizationID: orgID,
		UserID:         userID,
		Role:           role,
	})
}

// NewMemberUpdatedEvent is a convenience constructor for member.updated events
func NewMemberUpdatedEvent(orgID, userID, oldRole, newRole string) *OrganizationEvent {
	return NewMemberUpdated(orgID, uuid.NewString(), MemberUpdatedPayload{
		Version:        1,
		OrganizationID: orgID,
		UserID:         userID,
		OldRole:        oldRole,
		NewRole:        newRole,
	})
}

// NewMemberRemovedEvent is a convenience constructor for member.removed events
func NewMemberRemovedEvent(orgID, userID, removedBy string) *OrganizationEvent {
	return NewMemberRemoved(orgID, uuid.NewString(), MemberRemovedPayload{
		Version:        1,
		OrganizationID: orgID,
		UserID:         userID,
		RemovedBy:      removedBy,
	})
}

// NewInvitationSentEvent is a convenience constructor for invitation.sent events
func NewInvitationSentEvent(orgID, invitationID, inviteeEmail, role, invitedBy string) *OrganizationEvent {
	return NewInvitationSent(orgID, uuid.NewString(), InvitationSentPayload{
		Version:        1,
		OrganizationID: orgID,
		InvitationID:   invitationID,
		InviteeEmail:   inviteeEmail,
		Role:           role,
		InvitedBy:      invitedBy,
	})
}

// NewInvitationAcceptedEvent is a convenience constructor for invitation.accepted events
func NewInvitationAcceptedEvent(orgID, invitationID, userID, role string) *OrganizationEvent {
	return NewInvitationAccepted(orgID, uuid.NewString(), InvitationAcceptedPayload{
		Version:        1,
		OrganizationID: orgID,
		InvitationID:   invitationID,
		UserID:         userID,
		Role:           role,
	})
}

// NewInvitationDeclinedEvent is a convenience constructor for invitation.declined events
func NewInvitationDeclinedEvent(orgID, invitationID, userID, declinedBy string) *OrganizationEvent {
	return NewInvitationDeclined(orgID, uuid.NewString(), InvitationDeclinedPayload{
		Version:        1,
		OrganizationID: orgID,
		InvitationID:   invitationID,
		UserID:         userID,
		DeclinedBy:     declinedBy,
	})
}

// =============================================================================
// INTEGRATION EVENTS - Versioned for forward compatibility
// =============================================================================

// IntegrationCreatedPayload is published when an integration is created
// Version: 1.0
type IntegrationCreatedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	IntegrationID  string `json:"integration_id"`
	Provider       string `json:"provider"`
	Name           string `json:"name"`
	IsActive       bool   `json:"is_active"`
}

// IntegrationUpdatedPayload is published when integration settings change
// Version: 1.0
type IntegrationUpdatedPayload struct {
	Version        int      `json:"version"`
	OrganizationID string   `json:"organization_id"`
	IntegrationID  string   `json:"integration_id"`
	UpdatedFields  []string `json:"updated_fields,omitempty"`
	IsActive       *bool    `json:"is_active,omitempty"`
}

// IntegrationDeletedPayload is published when an integration is deleted
// Version: 1.0
type IntegrationDeletedPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	IntegrationID  string `json:"integration_id"`
	Provider       string `json:"provider"`
}

// IntegrationEnabledPayload is published when an integration is enabled
// Version: 1.0
type IntegrationEnabledPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	IntegrationID  string `json:"integration_id"`
	Provider       string `json:"provider"`
	Channel        string `json:"channel"`
}

// IntegrationDisabledPayload is published when an integration is disabled
// Version: 1.0
type IntegrationDisabledPayload struct {
	Version        int    `json:"version"`
	OrganizationID string `json:"organization_id"`
	IntegrationID  string `json:"integration_id"`
	Provider       string `json:"provider"`
	Channel        string `json:"channel"`
}

// IntegrationEvent wraps all integration events
type IntegrationEvent struct {
	BaseEvent
	*IntegrationCreatedPayload
	*IntegrationUpdatedPayload
	*IntegrationDeletedPayload
	*IntegrationEnabledPayload
	*IntegrationDisabledPayload
}

// NewIntegrationCreated constructs an IntegrationCreatedEvent
func NewIntegrationCreated(orgID, correlationID string, p IntegrationCreatedPayload) *IntegrationEvent {
	p.Version = 1
	return &IntegrationEvent{
		BaseEvent:                 NewBase(EventIntegrationCreated, orgID, correlationID, nil),
		IntegrationCreatedPayload: &p,
	}
}

// NewIntegrationUpdated constructs an IntegrationUpdatedEvent
func NewIntegrationUpdated(orgID, correlationID string, p IntegrationUpdatedPayload) *IntegrationEvent {
	p.Version = 1
	return &IntegrationEvent{
		BaseEvent:                 NewBase(EventIntegrationUpdated, orgID, correlationID, nil),
		IntegrationUpdatedPayload: &p,
	}
}

// NewIntegrationDeleted constructs an IntegrationDeletedEvent
func NewIntegrationDeleted(orgID, correlationID string, p IntegrationDeletedPayload) *IntegrationEvent {
	p.Version = 1
	return &IntegrationEvent{
		BaseEvent:                 NewBase(EventIntegrationDeleted, orgID, correlationID, nil),
		IntegrationDeletedPayload: &p,
	}
}

// NewIntegrationEnabled constructs an IntegrationEnabledEvent
func NewIntegrationEnabled(orgID, correlationID string, p IntegrationEnabledPayload) *IntegrationEvent {
	p.Version = 1
	return &IntegrationEvent{
		BaseEvent:                 NewBase(EventIntegrationEnabled, orgID, correlationID, nil),
		IntegrationEnabledPayload: &p,
	}
}

// NewIntegrationDisabled constructs an IntegrationDisabledEvent
func NewIntegrationDisabled(orgID, correlationID string, p IntegrationDisabledPayload) *IntegrationEvent {
	p.Version = 1
	return &IntegrationEvent{
		BaseEvent:                  NewBase(EventIntegrationDisabled, orgID, correlationID, nil),
		IntegrationDisabledPayload: &p,
	}
}

// =============================================================================
// INTEGRATION PUBLISH CONSTRUCTORS
// =============================================================================

// NewIntegrationCreatedEvent is a convenience constructor for integration.created events
func NewIntegrationCreatedEvent(orgID, integrationID, provider, name string, isActive bool) *IntegrationEvent {
	return NewIntegrationCreated(orgID, uuid.NewString(), IntegrationCreatedPayload{
		Version:        1,
		OrganizationID: orgID,
		IntegrationID:  integrationID,
		Provider:       provider,
		Name:           name,
		IsActive:       isActive,
	})
}

// NewIntegrationUpdatedEvent is a convenience constructor for integration.updated events
func NewIntegrationUpdatedEvent(orgID, integrationID string, updatedFields []string, isActive *bool) *IntegrationEvent {
	return NewIntegrationUpdated(orgID, uuid.NewString(), IntegrationUpdatedPayload{
		Version:        1,
		OrganizationID: orgID,
		IntegrationID:  integrationID,
		UpdatedFields:  updatedFields,
		IsActive:       isActive,
	})
}

// NewIntegrationDeletedEvent is a convenience constructor for integration.deleted events
func NewIntegrationDeletedEvent(orgID, integrationID, provider string) *IntegrationEvent {
	return NewIntegrationDeleted(orgID, uuid.NewString(), IntegrationDeletedPayload{
		Version:        1,
		OrganizationID: orgID,
		IntegrationID:  integrationID,
		Provider:       provider,
	})
}

// NewIntegrationEnabledEvent is a convenience constructor for integration.enabled events
func NewIntegrationEnabledEvent(orgID, integrationID, provider, channel string) *IntegrationEvent {
	return NewIntegrationEnabled(orgID, uuid.NewString(), IntegrationEnabledPayload{
		Version:        1,
		OrganizationID: orgID,
		IntegrationID:  integrationID,
		Provider:       provider,
		Channel:        channel,
	})
}

// End of file - actual publishing is done in service code
// Usage: topics.OrganizationEventTopic.Publish(ctx, events.NewOrgCreatedEvent(...))
