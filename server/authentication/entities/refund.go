package entities

import "time"

type Refund struct {
	Id                    string
	OrganizationId        string
	SubscriptionId        string
	StripeRefundedId      string
	StripePaymentIntentId string
	Amount                int
	Currency              string
	Status                string
	Reason                *string
	CreatedAt             *time.Time
	UpdatedAt             *time.Time
}
