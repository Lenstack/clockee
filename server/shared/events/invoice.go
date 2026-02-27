package events

import (
	"errors"
	"time"
)

type InvoiceStatus string

const (
	InvoiceStatusPending   InvoiceStatus = "pending"
	InvoiceStatusIssued    InvoiceStatus = "issued"
	InvoiceStatusOverdue   InvoiceStatus = "overdue"
	InvoiceStatusCancelled InvoiceStatus = "cancelled"
)

type InvoiceEvent struct {
	BaseEvent
	InvoiceId      string        `json:"invoice_id"`
	CustomerId     string        `json:"customer_id"`
	PaymentId      string        `json:"payment_id"`
	SubscriptionId string        `json:"subscription_id,omitempty"`
	AmountCents    int64         `json:"amount_cents"`
	Currency       string        `json:"currency"`
	Status         InvoiceStatus `json:"status"`
	IssuedAt       time.Time     `json:"issued_at"`
	DueAt          time.Time     `json:"due_at"`
}

func (e InvoiceEvent) Validate() error {
	if e.InvoiceId == "" {
		return errors.New("invoice_id is required")
	}
	if e.CustomerId == "" {
		return errors.New("customer_id is required")
	}
	if e.PaymentId == "" {
		return errors.New("payment_id is required")
	}
	if e.AmountCents < 0 {
		return errors.New("amount_cents cannot be negative")
	}
	if !ValidCurrencies[e.Currency] {
		return errors.New("unsupported currency: " + e.Currency)
	}
	if e.IssuedAt.IsZero() {
		return errors.New("issued_at is required")
	}
	if e.DueAt.Before(e.IssuedAt) {
		return errors.New("due_at cannot be before issued_at")
	}
	return nil
}
