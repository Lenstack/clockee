package events

import "github.com/google/uuid"

type InvoiceLineItem struct {
	Description string `json:"description"`
	Quantity    int    `json:"quantity"`
	UnitPrice   string `json:"unit_price"`
	Amount      string `json:"amount"`
}

type InvoiceRequestedPayload struct {
	InvoiceRequestID uuid.UUID         `json:"invoice_request_id"`
	CustomerID       uuid.UUID         `json:"customer_id"`
	AppointmentID    *uuid.UUID        `json:"appointment_id,omitempty"`
	PaymentID        uuid.UUID         `json:"payment_id"`
	Amount           string            `json:"amount"`
	Currency         string            `json:"currency"`
	LineItems        []InvoiceLineItem `json:"line_items"`
}

type InvoiceGeneratedPayload struct {
	InvoiceID     uuid.UUID `json:"invoice_id"`
	CustomerID    uuid.UUID `json:"customer_id"`
	PaymentID     uuid.UUID `json:"payment_id"`
	InvoiceNumber string    `json:"invoice_number"`
	StorageURL    string    `json:"storage_url"`
}

type InvoiceDeliveredPayload struct {
	InvoiceID  uuid.UUID `json:"invoice_id"`
	CustomerID uuid.UUID `json:"customer_id"`
	Channel    string    `json:"channel"` // "email"|"in_app"
}

type InvoiceEvent struct {
	BaseEvent

	InvoiceRequested *InvoiceRequestedPayload `json:"invoice_requested,omitempty"`
	InvoiceGenerated *InvoiceGeneratedPayload `json:"invoice_generated,omitempty"`
	InvoiceDelivered *InvoiceDeliveredPayload `json:"invoice_delivered,omitempty"`
}
