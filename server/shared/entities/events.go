package entities

import "time"

type AppointmentCreatedEvent struct {
}

type AppointmentStatusEvent struct {
}

type StaffAvailabilityEvent struct {
}

type CustomerUpdatedEvent struct {
	CustomerId     string
	OrganizationId string
	EventType      string
	Timestamp      *time.Time
	Before         *Customer
	After          *Customer
}

type BusinessRuleCreatedEvent struct {
	BusinessRuleId string
	OrganizationId string
	EventType      string
	Timestamp      *time.Time
	Before         *BusinessRule
	After          *BusinessRule
}

type BusinessRuleUpdatedEvent struct {
	BusinessRuleId string
	OrganizationId string
	EventType      string
	Timestamp      *time.Time
	Before         *BusinessRule
	After          *BusinessRule
}

type BusinessRuleDeletedEvent struct {
	BusinessRuleId string
	OrganizationId string
	EventType      string
	Timestamp      *time.Time
	Before         *BusinessRule
	After          *BusinessRule
}

type WebhookCreatedEvent struct {
	WebhookId      string
	OrganizationId string
	EventType      string
	Timestamp      *time.Time
	Before         *Webhook
	After          *Webhook
}

type WebhookUpdatedEvent struct {
	WebhookId      string
	OrganizationId string
	EventType      string
	Timestamp      *time.Time
	Before         *Webhook
	After          *Webhook
}

type WebhookDeletedEvent struct {
	WebhookId      string
	OrganizationId string
	EventType      string
	Timestamp      *time.Time
	Before         *Webhook
	After          *Webhook
}
