package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetQueueEntriesRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
	LocationId     string `json:"location_id"`
	Status         string `json:"status"`
	shared.PageRequest
}

type GetQueueEntriesResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	QueueEntries []*entities.QueueEntry `json:"queue_entries"`
	shared.PageResponse
}
