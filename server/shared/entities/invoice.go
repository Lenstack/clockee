package entities

import "time"

type Invoice struct {
	Id               string
	OrganizationId   string
	SubscriptionId   *string
	StripeInvoiceId  string
	AmountDue        float64
	AmountPaid       float64
	AmountRemaining  float64
	Currency         string
	Status           string
	InvoicePdf       *string
	HostedInvoiceUrl *string
	DueDate          *time.Time
	PaidAt           *time.Time
	CreatedAt        *time.Time
	UpdatedAt        *time.Time
	DeletedAt        *time.Time
}
