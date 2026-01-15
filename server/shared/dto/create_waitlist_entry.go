package dto

import (
	"encore.app/server/shared/entities"
)

type CreateWaitlistEntryRequest struct {
}

type CreateWaitlistEntryResponse struct {
	Code            int                  `json:"code"`
	Message         string               `json:"message"`
	WaitlistEntries []*entities.Waitlist `json:"waitlist_entries"`
}
