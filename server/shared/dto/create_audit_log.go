package dto

import "encoding/json"

type CreateAuditLogRequest struct {
	OrganizationId string          `json:"organization_id" validate:"required,uuid"`
	UserId         *string         `json:"user_id,omitempty"`
	Action         string          `json:"action" validate:"required,oneof=create update delete view export login logout invite revoke approve reject"`
	EntityType     string          `json:"entity_type" validate:"required"`
	EntityId       string          `json:"entity_id" validate:"required,uuid"`
	OldData        json.RawMessage `json:"old_data,omitempty"`
	NewData        json.RawMessage `json:"new_data,omitempty"`
	Changes        json.RawMessage `json:"changes,omitempty"`
	IpAddress      *string         `json:"ip_address,omitempty"`
	UserAgent      *string         `json:"user_agent,omitempty"`
	SessionId      *string         `json:"session_id,omitempty"`
	RequestId      *string         `json:"request_id,omitempty"`
}

type CreateAuditLogResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	LogId   string `json:"log_id"`
}
