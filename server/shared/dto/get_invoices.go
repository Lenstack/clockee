package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetInvoicesRequest struct {
	shared.PageRequest
}

type GetInvoicesResponse struct {
	Code         int                 `json:"code"`
	Message      string              `json:"message"`
	Invoices     []*entities.Invoice `json:"invoices"`
	PageResponse shared.PageResponse `json:"pagination"`
}
