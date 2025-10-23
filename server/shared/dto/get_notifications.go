package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetNotificationsRequest struct {
	Type        string `json:"type,omitempty" query:"type"`
	Category    string `json:"category,omitempty" query:"category"`
	Priority    int    `json:"priority,omitempty" query:"priority"`
	UnreadOnly  bool   `json:"unread_only,omitempty" query:"unread_only"`
	PageRequest shared.PageRequest
}

type GetNotificationsResponse struct {
	Code          int                      `json:"code"`
	Message       string                   `json:"message"`
	Notifications []*entities.Notification `json:"notifications"`
	Pagination    shared.PageResponse      `json:"pagination"`
}
