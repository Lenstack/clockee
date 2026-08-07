package events

// ── Scheduling constructors ──────────────────────────────────────────────────

func NewAppointmentBooked(orgID, correlationID string, p AppointmentBookedPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:         NewBase(EventAppointmentBooked, orgID, correlationID, nil),
		AppointmentBooked: &p,
	}
}

func NewAppointmentCancelled(orgID, correlationID string, causedBy *string, p AppointmentCancelledPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:            NewBase(EventAppointmentCancelled, orgID, correlationID, causedBy),
		AppointmentCancelled: &p,
	}
}

func NewAppointmentCompleted(orgID, correlationID string, causedBy *string, p AppointmentCompletedPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:            NewBase(EventAppointmentCompleted, orgID, correlationID, causedBy),
		AppointmentCompleted: &p,
	}
}

func NewAppointmentRescheduled(orgID, correlationID string, causedBy *string, p AppointmentRescheduledPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:              NewBase(EventAppointmentRescheduled, orgID, correlationID, causedBy),
		AppointmentRescheduled: &p,
	}
}

func NewStaffAssigned(orgID, correlationID string, causedBy *string, p StaffAssignedPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:     NewBase(EventStaffAssigned, orgID, correlationID, causedBy),
		StaffAssigned: &p,
	}
}

func NewAppointmentConfirmed(orgID, correlationID string, causedBy *string, p AppointmentConfirmedPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:            NewBase(EventAppointmentConfirmed, orgID, correlationID, causedBy),
		AppointmentConfirmed: &p,
	}
}

func NewAppointmentNoShow(orgID, correlationID string, causedBy *string, p AppointmentNoShowPayload) *SchedulingEvent {
	return &SchedulingEvent{
		BaseEvent:         NewBase(EventAppointmentNoShow, orgID, correlationID, causedBy),
		AppointmentNoShow: &p,
	}
}

// ── Payment constructors ─────────────────────────────────────────────────────

func NewPaymentSucceeded(orgID, correlationID string, causedBy *string, p PaymentSucceededPayload) *PaymentEvent {
	return &PaymentEvent{
		BaseEvent:        NewBase(EventPaymentSucceeded, orgID, correlationID, causedBy),
		PaymentSucceeded: &p,
	}
}

func NewPaymentInitiated(orgID, correlationID string, p PaymentInitiatedPayload) *PaymentEvent {
	return &PaymentEvent{
		BaseEvent:        NewBase(EventPaymentInitiated, orgID, correlationID, nil),
		PaymentInitiated: &p,
	}
}

func NewRefundIssued(orgID, correlationID string, causedBy *string, p RefundIssuedPayload) *PaymentEvent {
	return &PaymentEvent{
		BaseEvent:    NewBase(EventRefundIssued, orgID, correlationID, causedBy),
		RefundIssued: &p,
	}
}

func NewPaymentFailed(orgID, correlationID string, causedBy *string, p PaymentFailedPayload) *PaymentEvent {
	return &PaymentEvent{
		BaseEvent:     NewBase(EventPaymentFailed, orgID, correlationID, causedBy),
		PaymentFailed: &p,
	}
}

func NewStripeWebhookReceived(orgID, correlationID string, p StripeWebhookReceivedPayload) *PaymentEvent {
	return &PaymentEvent{
		BaseEvent:             NewBase(EventStripeWebhookReceived, orgID, correlationID, nil),
		StripeWebhookReceived: &p,
	}
}

func NewSubscriptionChanged(orgID, correlationID string, p SubscriptionChangedPayload) *PaymentEvent {
	return &PaymentEvent{
		BaseEvent:           NewBase(EventSubscriptionChanged, orgID, correlationID, nil),
		SubscriptionChanged: &p,
	}
}

// ── Notification constructors ────────────────────────────────────────────────

func NewNotificationRequested(orgID, correlationID string, causedBy *string, p NotificationRequestedPayload) *NotificationEvent {
	return &NotificationEvent{
		BaseEvent:             NewBase(EventNotificationRequested, orgID, correlationID, causedBy),
		NotificationRequested: &p,
	}
}

func NewReminderScheduled(orgID, correlationID string, causedBy *string, p ReminderScheduledPayload) *NotificationEvent {
	return &NotificationEvent{
		BaseEvent:         NewBase(EventReminderScheduled, orgID, correlationID, causedBy),
		ReminderScheduled: &p,
	}
}

// ── Usage constructors ───────────────────────────────────────────────────────

func NewUsageRecorded(orgID, correlationID string, causedBy *string, p UsageRecordedPayload) *UsageEvent {
	return &UsageEvent{
		BaseEvent:     NewBase(EventUsageRecorded, orgID, correlationID, causedBy),
		UsageRecorded: &p,
	}
}

func NewPlanLimitApproaching(orgID, correlationID string, causedBy *string, p PlanLimitApproachingPayload) *UsageEvent {
	return &UsageEvent{
		BaseEvent:            NewBase(EventPlanLimitApproaching, orgID, correlationID, causedBy),
		PlanLimitApproaching: &p,
	}
}

func NewPlanLimitExceeded(orgID, correlationID string, causedBy *string, p PlanLimitExceededPayload) *UsageEvent {
	return &UsageEvent{
		BaseEvent:         NewBase(EventPlanLimitExceeded, orgID, correlationID, causedBy),
		PlanLimitExceeded: &p,
	}
}

// ── Messaging constructors ───────────────────────────────────────────────────

func NewInboundMessageReceived(orgID, correlationID string, p InboundMessageReceivedPayload) *MessagingEvent {
	return &MessagingEvent{
		BaseEvent:              NewBase(EventInboundMessageReceived, orgID, correlationID, nil),
		InboundMessageReceived: &p,
	}
}

func NewConversationEscalated(orgID, correlationID string, causedBy *string, p ConversationEscalatedPayload) *MessagingEvent {
	return &MessagingEvent{
		BaseEvent:             NewBase(EventConversationEscalated, orgID, correlationID, causedBy),
		ConversationEscalated: &p,
	}
}

func NewOutboundMessageSent(orgID, correlationID string, causedBy *string, p OutboundMessageSentPayload) *MessagingEvent {
	return &MessagingEvent{
		BaseEvent:           NewBase(EventOutboundMessageSent, orgID, correlationID, causedBy),
		OutboundMessageSent: &p,
	}
}

func NewMessageDeliveryFailed(orgID, correlationID string, causedBy *string, p MessageDeliveryFailedPayload) *MessagingEvent {
	return &MessagingEvent{
		BaseEvent:             NewBase(EventMessageDeliveryFailed, orgID, correlationID, causedBy),
		MessageDeliveryFailed: &p,
	}
}

func NewConversationResolved(orgID, correlationID string, causedBy *string, p ConversationResolvedPayload) *MessagingEvent {
	return &MessagingEvent{
		BaseEvent:            NewBase(EventConversationResolved, orgID, correlationID, causedBy),
		ConversationResolved: &p,
	}
}

// ── Invoice constructors ─────────────────────────────────────────────────────

func NewInvoiceRequested(orgID, correlationID string, causedBy *string, p InvoiceRequestedPayload) *InvoiceEvent {
	return &InvoiceEvent{
		BaseEvent:        NewBase(EventInvoiceRequested, orgID, correlationID, causedBy),
		InvoiceRequested: &p,
	}
}

// ── Review constructors ──────────────────────────────────────────────────────

func NewReviewRequested(orgID, correlationID string, causedBy *string, p ReviewRequestedPayload) *ReviewEvent {
	return &ReviewEvent{
		BaseEvent:       NewBase(EventReviewRequested, orgID, correlationID, causedBy),
		ReviewRequested: &p,
	}
}

// ── Agent constructors ───────────────────────────────────────────────────────

func NewInboundMessageForAgent(orgID, correlationID string, causedBy *string, p InboundMessageForAgentPayload) *AgentEvent {
	return &AgentEvent{
		BaseEvent:      NewBase(EventAgentInboundMessage, orgID, correlationID, causedBy),
		InboundMessage: &p,
	}
}

func NewConversationStarted(orgID, correlationID string, p ConversationStartedPayload) *MessagingEvent {
	return &MessagingEvent{
		BaseEvent:           NewBase(EventConversationStarted, orgID, correlationID, nil),
		ConversationStarted: &p,
	}
}

func NewAgentResponseGenerated(orgID, correlationID string, causedBy *string, p AgentResponseGeneratedPayload) *AgentEvent {
	return &AgentEvent{
		BaseEvent:         NewBase(EventAgentResponseGenerated, orgID, correlationID, causedBy),
		ResponseGenerated: &p,
	}
}

func NewAgentBookingCreated(orgID, correlationID string, causedBy *string, p AgentBookingCreatedPayload) *AgentEvent {
	return &AgentEvent{
		BaseEvent:      NewBase(EventAgentBookingCreated, orgID, correlationID, causedBy),
		BookingCreated: &p,
	}
}

// ── Knowledge constructors ───────────────────────────────────────────────────

func NewKnowledgeSourceUploaded(orgID, correlationID string, p KnowledgeSourceUploadedPayload) *KnowledgeEvent {
	return &KnowledgeEvent{
		BaseEvent:      NewBase(EventKnowledgeSourceUploaded, orgID, correlationID, nil),
		SourceUploaded: &p,
	}
}

func NewKnowledgeSourceProcessed(orgID, correlationID string, causedBy *string, p KnowledgeSourceProcessedPayload) *KnowledgeEvent {
	return &KnowledgeEvent{
		BaseEvent:       NewBase(EventKnowledgeSourceProcessed, orgID, correlationID, causedBy),
		SourceProcessed: &p,
	}
}

func NewKnowledgeSourceFailed(orgID, correlationID string, causedBy *string, p KnowledgeSourceFailedPayload) *KnowledgeEvent {
	return &KnowledgeEvent{
		BaseEvent:    NewBase(EventKnowledgeSourceFailed, orgID, correlationID, causedBy),
		SourceFailed: &p,
	}
}

// ── Subscription constructors ─────────────────────────────────────────────────

func NewSubscriptionCreated(orgID, correlationID string, p SubscriptionCreatedPayload) *SubscriptionEvent {
	return &SubscriptionEvent{
		BaseEvent:           NewBase(EventSubscriptionCreated, orgID, correlationID, nil),
		SubscriptionCreated: &p,
	}
}

func NewSubscriptionUpdated(orgID, correlationID string, p SubscriptionUpdatedPayload) *SubscriptionEvent {
	return &SubscriptionEvent{
		BaseEvent:           NewBase(EventSubscriptionUpdated, orgID, correlationID, nil),
		SubscriptionUpdated: &p,
	}
}

func NewSubscriptionPaused(orgID, correlationID string, p SubscriptionPausedPayload) *SubscriptionEvent {
	return &SubscriptionEvent{
		BaseEvent:          NewBase(EventSubscriptionPaused, orgID, correlationID, nil),
		SubscriptionPaused: &p,
	}
}

func NewSubscriptionResumed(orgID, correlationID string, p SubscriptionResumedPayload) *SubscriptionEvent {
	return &SubscriptionEvent{
		BaseEvent:           NewBase(EventSubscriptionResumed, orgID, correlationID, nil),
		SubscriptionResumed: &p,
	}
}

func NewSubscriptionCancelled(orgID, correlationID string, p SubscriptionCancelledPayload) *SubscriptionEvent {
	return &SubscriptionEvent{
		BaseEvent:             NewBase(EventSubscriptionCancelled, orgID, correlationID, nil),
		SubscriptionCancelled: &p,
	}
}

func NewSubscriptionRenewed(orgID, correlationID string, p SubscriptionRenewedPayload) *SubscriptionEvent {
	return &SubscriptionEvent{
		BaseEvent:           NewBase(EventSubscriptionRenewed, orgID, correlationID, nil),
		SubscriptionRenewed: &p,
	}
}

// ── Inventory constructors ────────────────────────────────────────────────────

func NewLotReceived(orgID, correlationID string, p LotReceivedPayload) *InventoryEvent {
	return &InventoryEvent{
		BaseEvent:   NewBase(EventLotReceived, orgID, correlationID, nil),
		LotReceived: &p,
	}
}

func NewLotExpired(orgID, correlationID string, p LotExpiredPayload) *InventoryEvent {
	return &InventoryEvent{
		BaseEvent:  NewBase(EventLotExpired, orgID, correlationID, nil),
		LotExpired: &p,
	}
}

func NewStockConsumed(orgID, correlationID string, p StockConsumedPayload) *InventoryEvent {
	return &InventoryEvent{
		BaseEvent:     NewBase(EventStockConsumed, orgID, correlationID, nil),
		StockConsumed: &p,
	}
}

func NewStockLow(orgID, correlationID string, p StockLowPayload) *InventoryEvent {
	return &InventoryEvent{
		BaseEvent: NewBase(EventStockLow, orgID, correlationID, nil),
		StockLow:  &p,
	}
}
