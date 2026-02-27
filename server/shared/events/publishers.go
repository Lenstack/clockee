package events

import (
	"github.com/google/uuid"
)

// ── Scheduling constructors ──────────────────────────────────────────────────

func NewAppointmentBooked(orgID, correlationID uuid.UUID, p AppointmentBookedPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:         NewBase(EventAppointmentBooked, orgID, correlationID, nil),
		AppointmentBooked: &p,
	}
}

func NewAppointmentCancelled(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p AppointmentCancelledPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:            NewBase(EventAppointmentCancelled, orgID, correlationID, causedBy),
		AppointmentCancelled: &p,
	}
}

func NewAppointmentCompleted(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p AppointmentCompletedPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:            NewBase(EventAppointmentCompleted, orgID, correlationID, causedBy),
		AppointmentCompleted: &p,
	}
}

func NewAppointmentRescheduled(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p AppointmentRescheduledPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:              NewBase(EventAppointmentRescheduled, orgID, correlationID, causedBy),
		AppointmentRescheduled: &p,
	}
}

func NewStaffAssigned(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p StaffAssignedPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:     NewBase(EventStaffAssigned, orgID, correlationID, causedBy),
		StaffAssigned: &p,
	}
}

// ── Payment constructors ─────────────────────────────────────────────────────

func NewPaymentSucceeded(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p PaymentSucceededPayload) *PaymentEvent {
	return &PaymentEvent{
		BaseEvent:        NewBase(EventPaymentSucceeded, orgID, correlationID, causedBy),
		PaymentSucceeded: &p,
	}
}

func NewPaymentFailed(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p PaymentFailedPayload) *PaymentEvent {
	return &PaymentEvent{
		BaseEvent:     NewBase(EventPaymentFailed, orgID, correlationID, causedBy),
		PaymentFailed: &p,
	}
}

func NewStripeWebhookReceived(orgID, correlationID uuid.UUID, p StripeWebhookReceivedPayload) *PaymentEvent {
	return &PaymentEvent{
		BaseEvent:             NewBase(EventStripeWebhookReceived, orgID, correlationID, nil),
		StripeWebhookReceived: &p,
	}
}

func NewSubscriptionChanged(orgID, correlationID uuid.UUID, p SubscriptionChangedPayload) *PaymentEvent {
	return &PaymentEvent{
		BaseEvent:           NewBase(EventSubscriptionChanged, orgID, correlationID, nil),
		SubscriptionChanged: &p,
	}
}

// ── Notification constructors ────────────────────────────────────────────────

func NewNotificationRequested(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p NotificationRequestedPayload) *NotificationEvent {
	return &NotificationEvent{
		BaseEvent:             NewBase(EventNotificationRequested, orgID, correlationID, causedBy),
		NotificationRequested: &p,
	}
}

func NewReminderScheduled(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p ReminderScheduledPayload) *NotificationEvent {
	return &NotificationEvent{
		BaseEvent:         NewBase(EventReminderScheduled, orgID, correlationID, causedBy),
		ReminderScheduled: &p,
	}
}

// ── Usage constructors ───────────────────────────────────────────────────────

func NewUsageRecorded(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p UsageRecordedPayload) *UsageEvent {
	return &UsageEvent{
		BaseEvent:     NewBase(EventUsageRecorded, orgID, correlationID, causedBy),
		UsageRecorded: &p,
	}
}

// ── Messaging constructors ───────────────────────────────────────────────────

func NewInboundMessageReceived(orgID, correlationID uuid.UUID, p InboundMessageReceivedPayload) *MessagingEvent {
	return &MessagingEvent{
		BaseEvent:              NewBase(EventInboundMessageReceived, orgID, correlationID, nil),
		InboundMessageReceived: &p,
	}
}

func NewConversationEscalated(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p ConversationEscalatedPayload) *MessagingEvent {
	return &MessagingEvent{
		BaseEvent:             NewBase(EventConversationEscalated, orgID, correlationID, causedBy),
		ConversationEscalated: &p,
	}
}

// ── Invoice constructors ─────────────────────────────────────────────────────

func NewInvoiceRequested(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p InvoiceRequestedPayload) *InvoiceEvent {
	return &InvoiceEvent{
		BaseEvent:        NewBase(EventInvoiceRequested, orgID, correlationID, causedBy),
		InvoiceRequested: &p,
	}
}

// ── Review constructors ──────────────────────────────────────────────────────

func NewReviewRequested(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p ReviewRequestedPayload) *ReviewEvent {
	return &ReviewEvent{
		BaseEvent:       NewBase(EventReviewRequested, orgID, correlationID, causedBy),
		ReviewRequested: &p,
	}
}

// ── Agent constructors ───────────────────────────────────────────────────────

func NewAgentResponseGenerated(orgID, correlationID uuid.UUID, causedBy *uuid.UUID, p AgentResponseGeneratedPayload) *AgentEvent {
	return &AgentEvent{
		BaseEvent:         NewBase(EventAgentResponseGenerated, orgID, correlationID, causedBy),
		ResponseGenerated: &p,
	}
}
