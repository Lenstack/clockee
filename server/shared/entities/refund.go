package entities

import (
	"encoding/json"
	"time"
)

type Refund struct {
	Id             string
	PaymentId      string
	StripeRefundId string
	Amount         float64
	Currency       string
	Reason         *string
	Description    *string
	Status         string
	FailureReason  *string
	Metadata       json.RawMessage
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
	DeletedAt      *time.Time
}
