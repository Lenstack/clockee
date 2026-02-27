package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetWaitlistEntriesRequest struct {
	shared.PageRequest
}

type GetWaitlistEntriesResponse struct {
	Code            int                       `json:"code"`
	Message         string                    `json:"message"`
	WaitlistEntries []*entities.WaitlistEntry `json:"waitlist_entries"`
	shared.PageResponse
}
