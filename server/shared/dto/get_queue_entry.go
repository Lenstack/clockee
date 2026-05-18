package dto

import "encore.app/server/shared/entities"

type GetQueueEntryRequest struct {
}

type GetQueueEntryResponse struct {
	Code       int                  `json:"code"`
	Message    string               `json:"message"`
	QueueEntry *entities.QueueEntry `json:"queue_entry"`
}
