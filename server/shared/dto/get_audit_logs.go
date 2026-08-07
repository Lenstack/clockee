package dto

import (
	"encoding/json"
	"time"

	"encore.app/server/shared"
)

type GetAuditLogsRequest struct {
	Page  int `query:"page" json:"page"`
	Limit int `query:"limit" json:"limit"`
}

type AuditLogItem struct {
	ID             string          `json:"id"`
	OrganizationID string          `json:"organization_id"`
	UserID         string          `json:"user_id"`
	Action         string          `json:"action"`
	EntityType     string          `json:"entity_type"`
	EntityID       string          `json:"entity_id"`
	OldData        json.RawMessage `json:"old_data,omitempty"`
	NewData        json.RawMessage `json:"new_data,omitempty"`
	Changes        json.RawMessage `json:"changes,omitempty"`
	IPAddress      *string         `json:"ip_address,omitempty"`
	UserAgent      *string         `json:"user_agent,omitempty"`
	CreatedAt      *time.Time      `json:"created_at"`
}

type GetAuditLogsResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	AuditLogs  []*AuditLogItem     `json:"audit_logs"`
	Pagination shared.PageResponse `json:"pagination"` // Use shared.PageResponse in actual implementation
}
