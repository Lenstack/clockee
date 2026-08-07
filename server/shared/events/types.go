package events

// EventType constants — "domain.entity.verb" convention.
// Using constants (not iota) so the string is stable across deploys
// and readable in logs, traces, and the DLQ.

// ── Scheduling ───────────────────────────────────────────────────────────────
const (
	EventAppointmentBooked      = "scheduling.appointment.booked"
	EventAppointmentConfirmed   = "scheduling.appointment.confirmed"
	EventAppointmentCancelled   = "scheduling.appointment.cancelled"
	EventAppointmentRescheduled = "scheduling.appointment.rescheduled"
	EventAppointmentCompleted   = "scheduling.appointment.completed"
	EventAppointmentNoShow      = "scheduling.appointment.no_show"
	EventWaitlistSlotAvailable  = "scheduling.waitlist.slot_available"
	EventStaffAssigned          = "scheduling.staff.assigned"
	EventMeetingPollFinalized   = "scheduling.poll.finalized"
)

// ── Payment ──────────────────────────────────────────────────────────────────
const (
	EventPaymentInitiated      = "payment.payment.initiated"
	EventPaymentSucceeded      = "payment.payment.succeeded"
	EventPaymentFailed         = "payment.payment.failed"
	EventRefundIssued          = "payment.refund.issued"
	EventPayoutCompleted       = "payment.payout.completed"
	EventStripeWebhookReceived = "payment.stripe.webhook_received"
	EventSubscriptionChanged   = "payment.subscription.changed"
)

// ── Messaging ────────────────────────────────────────────────────────────────
const (
	EventConversationStarted    = "messaging.conversation.started"
	EventInboundMessageReceived = "messaging.message.inbound_received"
	EventOutboundMessageSent    = "messaging.message.outbound_sent"
	EventMessageDeliveryFailed  = "messaging.message.delivery_failed"
	EventConversationEscalated  = "messaging.conversation.escalated"
	EventConversationResolved   = "messaging.conversation.resolved"
)

// ── Notification ─────────────────────────────────────────────────────────────
const (
	EventNotificationRequested = "notification.notification.requested"
	EventNotificationSent      = "notification.notification.sent"
	EventNotificationFailed    = "notification.notification.failed"
	EventReminderScheduled     = "notification.reminder.scheduled"
)

// ── Usage ────────────────────────────────────────────────────────────────────
const (
	EventUsageRecorded        = "usage.metric.recorded"
	EventPlanLimitApproaching = "usage.limit.approaching"
	EventPlanLimitExceeded    = "usage.limit.exceeded"
)

// ── Agent ────────────────────────────────────────────────────────────────────
const (
	EventAgentInboundMessage    = "agent.message.inbound"
	EventAgentResponseGenerated = "agent.response.generated"
	EventAgentBookingCreated    = "agent.booking.created"
	EventAgentFeedbackReceived  = "agent.feedback.received"
)

// ── Knowledge ────────────────────────────────────────────────────────────────
const (
	EventKnowledgeSourceUploaded  = "knowledge.source.uploaded"
	EventKnowledgeSourceProcessed = "knowledge.source.processed"
	EventKnowledgeSourceFailed    = "knowledge.source.failed"
)

// ── Review ───────────────────────────────────────────────────────────────────
const (
	EventReviewRequested = "review.review.requested"
	EventReviewSubmitted = "review.review.submitted"
	EventReviewResponded = "review.review.responded"
)

// ── Invoice ──────────────────────────────────────────────────────────────────
const (
	EventInvoiceRequested = "invoice.invoice.requested"
	EventInvoiceGenerated = "invoice.invoice.generated"
	EventInvoiceDelivered = "invoice.invoice.delivered"
)

// ── Auth ────────────────────────────────────────────────────────────────────
const (
	EventUserCreated              = "auth.user.created"
	EventUserUpdated              = "auth.user.updated"
	EventUserDeleted              = "auth.user.deleted"
	EventUserLoggedIn             = "auth.user.logged_in"
	EventUserLoggedOut            = "auth.user.logged_out"
	EventSwitchActiveOrganization = "auth.session.switch_active_organization"
)

// ── Organization ─────────────────────────────────────────────────────────────
const (
	EventOrgCreated         = "organization.created"
	EventOrgUpdated         = "organization.updated"
	EventOrgDeleted         = "organization.deleted"
	EventOrgOnboarded       = "organization.onboarded"
	EventMemberInvited      = "organization.member.invited"
	EventMemberJoined       = "organization.member.joined"
	EventMemberUpdated      = "organization.member.updated"
	EventMemberRemoved      = "organization.member.removed"
	EventInvitationSent     = "organization.invitation.sent"
	EventInvitationAccepted = "organization.invitation.accepted"
	EventInvitationDeclined = "organization.invitation.declined"
)

// ── Integration ───────────────────────────────────────────────────────────────
const (
	EventIntegrationCreated  = "integration.created"
	EventIntegrationUpdated  = "integration.updated"
	EventIntegrationDeleted  = "integration.deleted"
	EventIntegrationEnabled  = "integration.enabled"
	EventIntegrationDisabled = "integration.disabled"
)

// ── Inventory ─────────────────────────────────────────────────────────────────
const (
	EventLotReceived   = "inventory.lot.received"
	EventLotExpired    = "inventory.lot.expired"
	EventStockConsumed = "inventory.stock.consumed"
	EventStockLow      = "inventory.stock.low"
)
