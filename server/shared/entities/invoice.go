package entities

import "time"

type Invoice struct {
	Id          string    `json:"id"`
	Number      string    `json:"number"`
	AmountDue   int       `json:"amount_due"`
	AmountPaid  int       `json:"amount_paid"`
	Currency    string    `json:"currency"`
	Status      string    `json:"status"`
	InvoiceURL  string    `json:"invoice_url"`
	PDFURL      string    `json:"pdf_url"`
	PeriodStart time.Time `json:"period_start"`
	PeriodEnd   time.Time `json:"period_end"`
	CreatedAt   time.Time `json:"created_at"`
}
