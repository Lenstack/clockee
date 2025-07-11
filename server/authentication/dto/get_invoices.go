package dto

import "encore.app/server/authentication/entities"

type GetInvoicesResponse struct {
	Code     int                 `json:"code"`
	Message  string              `json:"message"`
	Invoices []*entities.Invoice `json:"invoices"`
}
