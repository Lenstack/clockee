package dto

import "encore.app/server/shared/entities"

type GetNotificationsRequest struct {
	Page   int    `json:"page,omitempty" validate:"omitempty,min=1"`
	Limit  int    `json:"limit,omitempty" validate:"omitempty,min=1,max=100"`
	Status string `json:"status,omitempty" validate:"omitempty,oneof=unread read"`
	Type   string `json:"type,omitempty" validate:"omitempty,oneof=email sms push system whatsapp"`
}

type GetNotificationsResponse struct {
	Code          int                      `json:"code"`
	Message       string                   `json:"message"`
	Notifications []*entities.Notification `json:"notifications"`
	Total         int                      `json:"total"`
	Page          int                      `json:"page"`
	Limit         int                      `json:"limit"`
}
