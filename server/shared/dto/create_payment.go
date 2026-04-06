package dto

import (
	"encoding/json"

	"encore.app/server/shared"
)

// ============================================================================
// PAYMENTS
// ============================================================================

type GetPaymentsRequest struct {
	shared.PageRequest
}

type PaymentResponse struct {
	Id                string          `json:"id"`
	OrganizationId    string          `json:"organization_id"`
	OrderId           *string         `json:"order_id,omitempty"`
	CustomerId        *string         `json:"customer_id,omitempty"`
	PaymentMethodId   *string         `json:"payment_method_id,omitempty"`
	EntityType        *string         `json:"entity_type,omitempty"`
	EntityId          *string         `json:"entity_id,omitempty"`
	Provider          string          `json:"provider"`
	ProviderPaymentId *string         `json:"provider_payment_id,omitempty"`
	ProviderChargeId  *string         `json:"provider_charge_id,omitempty"`
	Type              string          `json:"type"`
	PaymentType       string          `json:"payment_type"`
	Status            string          `json:"status"`
	Currency          string          `json:"currency"`
	Amount            float64         `json:"amount"`
	TipAmount         float64         `json:"tip_amount"`
	RefundedAmount    float64         `json:"refunded_amount"`
	FailureReason     string          `json:"failure_reason,omitempty"`
	ErrorCode         string          `json:"error_code,omitempty"`
	Metadata          json.RawMessage `json:"metadata"`
	CreatedAt         string          `json:"created_at"`
	UpdatedAt         string          `json:"updated_at"`
}

type GetPaymentsResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Payments   []*PaymentResponse  `json:"payments"`
	Pagination shared.PageResponse `json:"pagination"`
}

type GetPaymentRequest struct {
	PaymentId string `query:"payment_id" validate:"required,uuid"`
}

type GetPaymentResponse struct {
	Code    int              `json:"code"`
	Message string           `json:"message"`
	Payment *PaymentResponse `json:"payment"`
}

type CreatePaymentRequest struct {
	OrganizationId    string          `json:"organization_id" validate:"required,uuid"`
	OrderId           *string         `json:"order_id,omitempty"`
	CustomerId        string          `json:"customer_id" validate:"required,uuid"`
	PaymentMethodId   *string         `json:"payment_method_id,omitempty"`
	EntityType        *string         `json:"entity_type,omitempty"`
	EntityId          *string         `json:"entity_id,omitempty"`
	Provider          string          `json:"provider" validate:"required"`
	ProviderPaymentId *string         `json:"provider_payment_id,omitempty"`
	Type              string          `json:"type" validate:"required"`
	PaymentType       string          `json:"payment_type" validate:"required"`
	Currency          string          `json:"currency" validate:"required"`
	Amount            float64         `json:"amount" validate:"required,gt=0"`
	TipAmount         float64         `json:"tip_amount"`
	Metadata          json.RawMessage `json:"metadata,omitempty"`
}

type CreatePaymentResponse struct {
	Code      int    `json:"code"`
	Message   string `json:"message"`
	PaymentId string `json:"payment_id"`
}

type UpdatePaymentStatusRequest struct {
	OrganizationId string  `json:"organization_id" validate:"required,uuid"`
	Status         string  `json:"status" validate:"required,oneof=pending processing authorized captured succeeded failed cancelled refunded partially_refunded requires_action disputed"`
	FailureReason  *string `json:"failure_reason,omitempty"`
	ErrorCode      *string `json:"error_code,omitempty"`
	ErrorMessage   *string `json:"error_message,omitempty"`
	RetryCount     int     `json:"retry_count"`
}

type UpdatePaymentStatusResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type RefundPaymentRequest struct {
	PaymentId      string  `json:"payment_id" validate:"required,uuid"`
	Amount         float64 `json:"amount" validate:"required,gt=0"`
	StripeRefundId string  `json:"stripe_refund_id"`
	Reason         string  `json:"reason" validate:"required,oneof=duplicate fraudulent requested_by_customer no_show service_not_delivered quality_issue duplicate_charge other"`
}

type RefundPaymentResponse struct {
	Code     int    `json:"code"`
	Message  string `json:"message"`
	RefundId string `json:"refund_id"`
}

type StripeWebhookRequest struct {
	EventId    string `json:"event_id" validate:"required"`
	EventType  string `json:"event_type" validate:"required"`
	RawPayload string `json:"raw_payload" validate:"required"`
	AccountId  string `json:"account_id,omitempty"`
}

type StripeWebhookResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
