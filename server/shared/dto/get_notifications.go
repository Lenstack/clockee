package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetNotificationsRequest struct {
	shared.PageRequest
}

type GetNotificationsResponse struct {
	Code          int                      `json:"code"`
	Message       string                   `json:"message"`
	Notifications []*entities.Notification `json:"notifications"`
	Pagination    shared.PageResponse      `json:"pagination"`
}
