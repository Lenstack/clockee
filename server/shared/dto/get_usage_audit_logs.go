package dto

import "encore.app/server/shared"

type GetUsageAuditLogsRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	UserId         string `query:"user_id"`
	Action         string `query:"action"`
	EntityType     string `query:"entity_type"`
	EntityId       string `query:"entity_id"`
	DateFrom       string `query:"date_from"`
	DateTo         string `query:"date_to"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type GetUsageAuditLogsResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Logs       []*AuditLogResponse `json:"logs"`
	Pagination shared.PageResponse `json:"pagination"`
}
