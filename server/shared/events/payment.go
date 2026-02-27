package events

import "github.com/google/uuid"

type PaymentInitiatedPayload struct {
	PaymentID             uuid.UUID  `json:"payment_id"`
	AppointmentID         *uuid.UUID `json:"appointment_id,omitempty"`
	CustomerID            uuid.UUID  `json:"customer_id"`
	StripePaymentIntentID string     `json:"stripe_payment_intent_id"`
	Amount                string     `json:"amount"` // decimal string
	Currency              string     `json:"currency"`
	PaymentType           string     `json:"payment_type"` // "full" | "deposit"
}

type PaymentSucceededPayload struct {
	PaymentID             uuid.UUID  `json:"payment_id"`
	AppointmentID         *uuid.UUID `json:"appointment_id,omitempty"`
	CustomerID            uuid.UUID  `json:"customer_id"`
	StripePaymentIntentID string     `json:"stripe_payment_intent_id"`
	StripeChargeID        string     `json:"stripe_charge_id"`
	StripeAccountID       string     `json:"stripe_account_id"` // Connect account
	Amount                string     `json:"amount"`
	ApplicationFee        string     `json:"application_fee"`
	Currency              string     `json:"currency"`
	PaymentMethod         string     `json:"payment_method"`
}

type PaymentFailedPayload struct {
	PaymentID             uuid.UUID  `json:"payment_id"`
	AppointmentID         *uuid.UUID `json:"appointment_id,omitempty"`
	CustomerID            uuid.UUID  `json:"customer_id"`
	StripePaymentIntentID string     `json:"stripe_payment_intent_id"`
	Amount                string     `json:"amount"`
	Currency              string     `json:"currency"`
	FailureReason         string     `json:"failure_reason"`
	FailureCode           string     `json:"failure_code"` // Stripe decline code
	RetryCount            int        `json:"retry_count"`
}

type RefundIssuedPayload struct {
	RefundID       uuid.UUID `json:"refund_id"`
	PaymentID      uuid.UUID `json:"payment_id"`
	CustomerID     uuid.UUID `json:"customer_id"`
	StripeRefundID string    `json:"stripe_refund_id"`
	Amount         string    `json:"amount"`
	Currency       string    `json:"currency"`
	Reason         string    `json:"reason"`
	IssuedBy       uuid.UUID `json:"issued_by"`
}

type PayoutCompletedPayload struct {
	StripeAccountID string `json:"stripe_account_id"`
	StripePayoutID  string `json:"stripe_payout_id"`
	Amount          string `json:"amount"`
	Currency        string `json:"currency"`
	PlatformFee     string `json:"platform_fee"`
	NetAmount       string `json:"net_amount"`
}

type StripeWebhookReceivedPayload struct {
	StripeEventID string `json:"stripe_event_id"`
	RawEventType  string `json:"raw_event_type"` // e.g. "payment_intent.succeeded"
	AccountID     string `json:"account_id,omitempty"`
	RawPayload    string `json:"raw_payload"` // original Stripe JSON — never lose it
}

type SubscriptionChangedPayload struct {
	SubscriptionID       uuid.UUID `json:"subscription_id"`
	PlanID               uuid.UUID `json:"plan_id"`
	StripeSubscriptionID string    `json:"stripe_subscription_id"`
	PreviousStatus       string    `json:"previous_status"`
	NewStatus            string    `json:"new_status"`
	ChangeType           string    `json:"change_type"` // "created"|"upgraded"|"downgraded"|"cancelled"|"renewed"
}

type PaymentEvent struct {
	BaseEvent

	PaymentInitiated      *PaymentInitiatedPayload      `json:"payment_initiated,omitempty"`
	PaymentSucceeded      *PaymentSucceededPayload      `json:"payment_succeeded,omitempty"`
	PaymentFailed         *PaymentFailedPayload         `json:"payment_failed,omitempty"`
	RefundIssued          *RefundIssuedPayload          `json:"refund_issued,omitempty"`
	PayoutCompleted       *PayoutCompletedPayload       `json:"payout_completed,omitempty"`
	StripeWebhookReceived *StripeWebhookReceivedPayload `json:"stripe_webhook_received,omitempty"`
	SubscriptionChanged   *SubscriptionChangedPayload   `json:"subscription_changed,omitempty"`
}
