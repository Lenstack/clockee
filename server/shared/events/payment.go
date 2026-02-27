package events

import "errors"

type PaymentStatus string

const (
	PaymentStatusInitiated PaymentStatus = "initiated"
	PaymentStatusCompleted PaymentStatus = "completed"
	PaymentStatusFailed    PaymentStatus = "failed"
	PaymentStatusRefunded  PaymentStatus = "refunded"
)

var ValidCurrencies = map[string]bool{
	"USD": true, "EUR": true, "GBP": true, "COP": true,
}

type PaymentEvent struct {
	BaseEvent
	PaymentId      string        `json:"payment_id"`
	CustomerId     string        `json:"customer_id"`
	AppointmentId  string        `json:"appointment_id,omitempty"`
	SubscriptionId string        `json:"subscription_id,omitempty"`
	AmountCents    int64         `json:"amount_cents"`
	Currency       string        `json:"currency"`
	Status         PaymentStatus `json:"status"`
	Provider       string        `json:"provider"`
	ProviderRef    string        `json:"provider_ref"`
	FailureReason  string        `json:"failure_reason,omitempty"`
}

func (e PaymentEvent) Validate() error {
	if e.PaymentId == "" {
		return errors.New("payment_id is required")
	}
	if e.CustomerId == "" {
		return errors.New("customer_id is required")
	}
	if e.AmountCents < 0 {
		return errors.New("amount_cents cannot be negative")
	}
	if !ValidCurrencies[e.Currency] {
		return errors.New("unsupported currency: " + e.Currency)
	}
	if e.Status == "" {
		return errors.New("status is required")
	}
	if e.Provider == "" {
		return errors.New("provider is required")
	}
	return nil
}
