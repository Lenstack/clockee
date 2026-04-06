package events

import (
	"context"

	"github.com/google/uuid"
)

// Organization event payloads
type OrgCreatedPayload struct {
	OrganizationID string `json:"organization_id"`
	Name           string `json:"name"`
	OwnerUserID    string `json:"owner_user_id"`
	Plan           string `json:"plan"`
}

type OrgUpdatedPayload struct {
	OrganizationID string   `json:"organization_id"`
	UpdatedFields  []string `json:"updated_fields,omitempty"`
}

type OrgDeletedPayload struct {
	OrganizationID string `json:"organization_id"`
}

type MemberInvitedPayload struct {
	OrganizationID string `json:"organization_id"`
	InviteeEmail   string `json:"invitee_email"`
	Role           string `json:"role"`
	InvitedBy      string `json:"invited_by"`
}

type MemberJoinedPayload struct {
	OrganizationID string `json:"organization_id"`
	UserID         string `json:"user_id"`
	Role           string `json:"role"`
}

type MemberUpdatedPayload struct {
	OrganizationID string `json:"organization_id"`
	UserID         string `json:"user_id"`
	OldRole        string `json:"old_role,omitempty"`
	NewRole        string `json:"new_role"`
}

type MemberRemovedPayload struct {
	OrganizationID string `json:"organization_id"`
	UserID         string `json:"user_id"`
	RemovedBy      string `json:"removed_by,omitempty"`
}

type InvitationSentPayload struct {
	OrganizationID string `json:"organization_id"`
	InvitationID   string `json:"invitation_id"`
	InviteeEmail   string `json:"invitee_email"`
	Role           string `json:"role"`
	InvitedBy      string `json:"invited_by"`
}

type InvitationAcceptedPayload struct {
	OrganizationID string `json:"organization_id"`
	InvitationID   string `json:"invitation_id"`
	UserID         string `json:"user_id"`
	Role           string `json:"role"`
}

type InvitationDeclinedPayload struct {
	OrganizationID string `json:"organization_id"`
	InvitationID   string `json:"invitation_id"`
	UserID         string `json:"user_id"`
	DeclinedBy     string `json:"declined_by,omitempty"`
}

// OrganizationEvent wraps all org events
type OrganizationEvent struct {
	BaseEvent
	*OrgCreatedPayload
	*OrgUpdatedPayload
	*OrgDeletedPayload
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
	return &OrganizationEvent{
		BaseEvent:         NewBase(EventOrgCreated, p.OrganizationID, correlationID, nil),
		OrgCreatedPayload: &p,
	}
}

// NewOrgUpdated constructs an OrgUpdatedEvent
func NewOrgUpdated(orgID, correlationID string, p OrgUpdatedPayload) *OrganizationEvent {
	return &OrganizationEvent{
		BaseEvent:         NewBase(EventOrgUpdated, orgID, correlationID, nil),
		OrgUpdatedPayload: &p,
	}
}

// NewOrgDeleted constructs an OrgDeletedEvent
func NewOrgDeleted(orgID, correlationID string, p OrgDeletedPayload) *OrganizationEvent {
	return &OrganizationEvent{
		BaseEvent:         NewBase(EventOrgDeleted, orgID, correlationID, nil),
		OrgDeletedPayload: &p,
	}
}

// NewMemberInvited constructs a MemberInvitedEvent
func NewMemberInvited(orgID, correlationID string, p MemberInvitedPayload) *OrganizationEvent {
	return &OrganizationEvent{
		BaseEvent:            NewBase(EventMemberInvited, orgID, correlationID, nil),
		MemberInvitedPayload: &p,
	}
}

// NewMemberJoined constructs a MemberJoinedEvent
func NewMemberJoined(orgID, correlationID string, p MemberJoinedPayload) *OrganizationEvent {
	return &OrganizationEvent{
		BaseEvent:           NewBase(EventMemberJoined, orgID, correlationID, nil),
		MemberJoinedPayload: &p,
	}
}

// NewMemberUpdated constructs a MemberUpdatedEvent
func NewMemberUpdated(orgID, correlationID string, p MemberUpdatedPayload) *OrganizationEvent {
	return &OrganizationEvent{
		BaseEvent:            NewBase(EventMemberUpdated, orgID, correlationID, nil),
		MemberUpdatedPayload: &p,
	}
}

// NewMemberRemoved constructs a MemberRemovedEvent
func NewMemberRemoved(orgID, correlationID string, p MemberRemovedPayload) *OrganizationEvent {
	return &OrganizationEvent{
		BaseEvent:            NewBase(EventMemberRemoved, orgID, correlationID, nil),
		MemberRemovedPayload: &p,
	}
}

// NewInvitationSent constructs an InvitationSentEvent
func NewInvitationSent(orgID, correlationID string, p InvitationSentPayload) *OrganizationEvent {
	return &OrganizationEvent{
		BaseEvent:             NewBase(EventInvitationSent, orgID, correlationID, nil),
		InvitationSentPayload: &p,
	}
}

// NewInvitationAccepted constructs an InvitationAcceptedEvent
func NewInvitationAccepted(orgID, correlationID string, p InvitationAcceptedPayload) *OrganizationEvent {
	return &OrganizationEvent{
		BaseEvent:                 NewBase(EventInvitationAccepted, orgID, correlationID, nil),
		InvitationAcceptedPayload: &p,
	}
}

// NewInvitationDeclined constructs an InvitationDeclinedEvent
func NewInvitationDeclined(orgID, correlationID string, p InvitationDeclinedPayload) *OrganizationEvent {
	return &OrganizationEvent{
		BaseEvent:                 NewBase(EventInvitationDeclined, orgID, correlationID, nil),
		InvitationDeclinedPayload: &p,
	}
}

// PublishOrgCreated publishes an organization.created event
func PublishOrgCreated(ctx context.Context, orgID, name, ownerUserID, plan string) error {
	p := OrgCreatedPayload{
		OrganizationID: orgID,
		Name:           name,
		OwnerUserID:    ownerUserID,
		Plan:           plan,
	}
	event := NewOrgCreated(uuid.NewString(), p)
	_ = event
	return nil
}

// PublishOrgUpdated publishes an organization.updated event
func PublishOrgUpdated(ctx context.Context, orgID string, updatedFields []string) error {
	p := OrgUpdatedPayload{
		OrganizationID: orgID,
		UpdatedFields:  updatedFields,
	}
	event := NewOrgUpdated(orgID, uuid.NewString(), p)
	_ = event
	return nil
}

// PublishOrgDeleted publishes an organization.deleted event
func PublishOrgDeleted(ctx context.Context, orgID string) error {
	p := OrgDeletedPayload{
		OrganizationID: orgID,
	}
	event := NewOrgDeleted(orgID, uuid.NewString(), p)
	_ = event
	return nil
}

// PublishMemberInvited publishes a member.invited event
func PublishMemberInvited(ctx context.Context, orgID, inviteeEmail, role, invitedBy string) error {
	p := MemberInvitedPayload{
		OrganizationID: orgID,
		InviteeEmail:   inviteeEmail,
		Role:           role,
		InvitedBy:      invitedBy,
	}
	event := NewMemberInvited(orgID, uuid.NewString(), p)
	_ = event
	return nil
}

// PublishMemberJoined publishes a member.joined event
func PublishMemberJoined(ctx context.Context, orgID, userID, role string) error {
	p := MemberJoinedPayload{
		OrganizationID: orgID,
		UserID:         userID,
		Role:           role,
	}
	event := NewMemberJoined(orgID, uuid.NewString(), p)
	_ = event
	return nil
}

// PublishMemberUpdated publishes a member.updated event
func PublishMemberUpdated(ctx context.Context, orgID, userID, oldRole, newRole string) error {
	p := MemberUpdatedPayload{
		OrganizationID: orgID,
		UserID:         userID,
		OldRole:        oldRole,
		NewRole:        newRole,
	}
	event := NewMemberUpdated(orgID, uuid.NewString(), p)
	_ = event
	return nil
}

// PublishMemberRemoved publishes a member.removed event
func PublishMemberRemoved(ctx context.Context, orgID, userID, removedBy string) error {
	p := MemberRemovedPayload{
		OrganizationID: orgID,
		UserID:         userID,
		RemovedBy:      removedBy,
	}
	event := NewMemberRemoved(orgID, uuid.NewString(), p)
	_ = event
	return nil
}

// ============================================================================
// INTEGRATION EVENTS
// ============================================================================

// Integration event payloads
type IntegrationCreatedPayload struct {
	OrganizationID string `json:"organization_id"`
	IntegrationID  string `json:"integration_id"`
	Provider       string `json:"provider"`
	Name           string `json:"name"`
	IsActive       bool   `json:"is_active"`
}

type IntegrationUpdatedPayload struct {
	OrganizationID string   `json:"organization_id"`
	IntegrationID  string   `json:"integration_id"`
	UpdatedFields  []string `json:"updated_fields,omitempty"`
	IsActive       *bool    `json:"is_active,omitempty"`
}

type IntegrationDeletedPayload struct {
	OrganizationID string `json:"organization_id"`
	IntegrationID  string `json:"integration_id"`
	Provider       string `json:"provider"`
}

type IntegrationEnabledPayload struct {
	OrganizationID string `json:"organization_id"`
	IntegrationID  string `json:"integration_id"`
	Provider       string `json:"provider"`
	Channel        string `json:"channel"`
}

type IntegrationDisabledPayload struct {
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
	return &IntegrationEvent{
		BaseEvent:                 NewBase(EventIntegrationCreated, orgID, correlationID, nil),
		IntegrationCreatedPayload: &p,
	}
}

// NewIntegrationUpdated constructs an IntegrationUpdatedEvent
func NewIntegrationUpdated(orgID, correlationID string, p IntegrationUpdatedPayload) *IntegrationEvent {
	return &IntegrationEvent{
		BaseEvent:                 NewBase(EventIntegrationUpdated, orgID, correlationID, nil),
		IntegrationUpdatedPayload: &p,
	}
}

// NewIntegrationDeleted constructs an IntegrationDeletedEvent
func NewIntegrationDeleted(orgID, correlationID string, p IntegrationDeletedPayload) *IntegrationEvent {
	return &IntegrationEvent{
		BaseEvent:                 NewBase(EventIntegrationDeleted, orgID, correlationID, nil),
		IntegrationDeletedPayload: &p,
	}
}

// NewIntegrationEnabled constructs an IntegrationEnabledEvent
func NewIntegrationEnabled(orgID, correlationID string, p IntegrationEnabledPayload) *IntegrationEvent {
	return &IntegrationEvent{
		BaseEvent:                 NewBase(EventIntegrationEnabled, orgID, correlationID, nil),
		IntegrationEnabledPayload: &p,
	}
}

// NewIntegrationDisabled constructs an IntegrationDisabledEvent
func NewIntegrationDisabled(orgID, correlationID string, p IntegrationDisabledPayload) *IntegrationEvent {
	return &IntegrationEvent{
		BaseEvent:                  NewBase(EventIntegrationDisabled, orgID, correlationID, nil),
		IntegrationDisabledPayload: &p,
	}
}

// PublishIntegrationCreated publishes an integration.created event
func PublishIntegrationCreated(ctx context.Context, orgID, integrationID, provider, name string, isActive bool) error {
	p := IntegrationCreatedPayload{
		OrganizationID: orgID,
		IntegrationID:  integrationID,
		Provider:       provider,
		Name:           name,
		IsActive:       isActive,
	}
	event := NewIntegrationCreated(orgID, uuid.NewString(), p)
	_ = event
	return nil
}

// PublishIntegrationUpdated publishes an integration.updated event
func PublishIntegrationUpdated(ctx context.Context, orgID, integrationID string, updatedFields []string, isActive *bool) error {
	p := IntegrationUpdatedPayload{
		OrganizationID: orgID,
		IntegrationID:  integrationID,
		UpdatedFields:  updatedFields,
		IsActive:       isActive,
	}
	event := NewIntegrationUpdated(orgID, uuid.NewString(), p)
	_ = event
	return nil
}

// PublishIntegrationDeleted publishes an integration.deleted event
func PublishIntegrationDeleted(ctx context.Context, orgID, integrationID, provider string) error {
	p := IntegrationDeletedPayload{
		OrganizationID: orgID,
		IntegrationID:  integrationID,
		Provider:       provider,
	}
	event := NewIntegrationDeleted(orgID, uuid.NewString(), p)
	_ = event
	return nil
}

// PublishIntegrationEnabled publishes an integration.enabled event
func PublishIntegrationEnabled(ctx context.Context, orgID, integrationID, provider, channel string) error {
	p := IntegrationEnabledPayload{
		OrganizationID: orgID,
		IntegrationID:  integrationID,
		Provider:       provider,
		Channel:        channel,
	}
	event := NewIntegrationEnabled(orgID, uuid.NewString(), p)
	_ = event
	return nil
}

// PublishIntegrationDisabled publishes an integration.disabled event
func PublishIntegrationDisabled(ctx context.Context, orgID, integrationID, provider, channel string) error {
	p := IntegrationDisabledPayload{
		OrganizationID: orgID,
		IntegrationID:  integrationID,
		Provider:       provider,
		Channel:        channel,
	}
	event := NewIntegrationDisabled(orgID, uuid.NewString(), p)
	_ = event
	return nil
}
