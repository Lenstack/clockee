package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetNotificationsRequest struct {
	OrganizationId string `json:"organization_id"`
	Page           int    `query:"page" json:"page"`
	Limit          int    `query:"limit" json:"limit"`
}

type GetNotificationsResponse struct {
	Code          int                      `json:"code"`
	Message       string                   `json:"message"`
	Notifications []*entities.Notification `json:"notifications"`
	Pagination    shared.PageResponse      `json:"pagination"`
}
