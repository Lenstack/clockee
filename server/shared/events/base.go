package events

import (
	"time"

	"github.com/google/uuid"
)

// BaseEvent is embedded in every domain event.
// It carries correlation, tracing, and routing metadata.
type BaseEvent struct {
	// EventID is a unique identifier for this specific event emission.
	// Used for idempotency checks in consumers.
	EventID uuid.UUID `json:"event_id"`

	// EventType is the discriminator used to route/unmarshal the payload.
	// Convention: "domain.entity.verb" e.g. "scheduling.appointment.booked"
	EventType string `json:"event_type"`

	// OrganizationID enables multi-tenant filtering in every consumer.
	// Never nil — every event belongs to an org (use uuid.Nil for platform-level events).
	OrganizationID uuid.UUID `json:"organization_id"`

	// CorrelationID links all events produced by the same user action.
	// Set it once at the API boundary and propagate through all publishes.
	CorrelationID uuid.UUID `json:"correlation_id"`

	// CausationID is the EventID of the event that directly caused this one.
	// Builds a causal chain: API call → AppointmentBooked → ReminderScheduled
	CausationID *uuid.UUID `json:"causation_id,omitempty"`

	// ActorID is the user or system identity that triggered the action.
	ActorID *uuid.UUID `json:"actor_id,omitempty"`

	// Version enables schema evolution. Increment when payload shape changes.
	Version int `json:"version"`

	// OccurredAt is when the domain event actually happened (not when published).
	OccurredAt time.Time `json:"occurred_at"`

	// PublishedAt is set by the publisher just before calling topic.Publish().
	PublishedAt time.Time `json:"published_at"`
}

// NewBase constructs a BaseEvent with sensible defaults.
// Pass causationID = nil for root events (originating from an API call).
func NewBase(eventType string, orgID uuid.UUID, correlationID uuid.UUID, causationID *uuid.UUID) BaseEvent {
	now := time.Now().UTC()
	return BaseEvent{
		EventID:        uuid.New(),
		EventType:      eventType,
		OrganizationID: orgID,
		CorrelationID:  correlationID,
		CausationID:    causationID,
		Version:        1,
		OccurredAt:     now,
		PublishedAt:    now,
	}
}
