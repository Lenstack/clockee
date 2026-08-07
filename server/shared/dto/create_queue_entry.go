package dto

import "encore.app/server/shared/entities"

type CreateQueueEntryRequest struct {
	OrganizationId string  `json:"organization_id" validate:"required,uuid"`
	LocationId     *string `json:"location_id"`
	ServiceId      *string `json:"service_id"`
	StaffId        *string `json:"staff_id"`
	CustomerId     *string `json:"customer_id"`
	CustomerName   *string `json:"customer_name"`
	CustomerPhone  *string `json:"customer_phone"`
	Notes          *string `json:"notes"`
}

type CreateQueueEntryResponse struct {
	Code       int                  `json:"code"`
	Message    string               `json:"message"`
	QueueEntry *entities.QueueEntry `json:"queue_entry"`
}
