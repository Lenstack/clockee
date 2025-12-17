package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetInvoicesResponse struct {
	Code     int                 `json:"code"`
	Message  string              `json:"message"`
	Invoices []*entities.Invoice `json:"invoices"`
	shared.PageResponse
}
