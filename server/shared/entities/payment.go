package entities

import (
	"encoding/json"
	"time"
)

type Payment struct {
	Id                    string          `json:"id"`
	OrganizationId        string          `json:"organization_id"`
	AppointmentId         string          `json:"appointment_id,omitempty"`
	CustomerId            string          `json:"customer_id,omitempty"`
	StripePaymentIntentId string          `json:"stripe_payment_intent_id,omitempty"`
	StripeChargeId        string          `json:"stripe_charge_id,omitempty"`
	StripeAccountId       string          `json:"stripe_account_id,omitempty"`
	Amount                float64         `json:"amount"`
	Currency              string          `json:"currency"`
	PaymentType           string          `json:"payment_type"` // full, deposit, fee, subscription
	PaymentMethod         string          `json:"payment_method,omitempty"`
	Status                string          `json:"status"` // pending, processing, succeeded, failed, cancelled, refunded, partially_refunded, requires_action
	FailureReason         string          `json:"failure_reason,omitempty"`
	RefundAmount          float64         `json:"refund_amount"`
	ApplicationFeeAmount  float64         `json:"application_fee_amount"`
	TransferId            string          `json:"transfer_id,omitempty"`
	Metadata              json.RawMessage `json:"metadata,omitempty"`
	CreatedAt             *time.Time      `json:"created_at"`
	UpdatedAt             *time.Time      `json:"updated_at"`
}

type IncomingPaymentEvent struct{}
