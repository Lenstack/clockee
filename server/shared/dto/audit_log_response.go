package dto

import "encoding/json"

type AuditLogResponse struct {
	Id             string          `json:"id"`
	OrganizationId *string         `json:"organization_id,omitempty"`
	UserId         *string         `json:"user_id,omitempty"`
	Action         string          `json:"action"`
	EntityType     string          `json:"entity_type"`
	EntityId       string          `json:"entity_id"`
	OldData        json.RawMessage `json:"old_data,omitempty"`
	NewData        json.RawMessage `json:"new_data,omitempty"`
	Changes        json.RawMessage `json:"changes,omitempty"`
	IpAddress      *string         `json:"ip_address,omitempty"`
	UserAgent      *string         `json:"user_agent,omitempty"`
	SessionId      *string         `json:"session_id,omitempty"`
	RequestId      *string         `json:"request_id,omitempty"`
	CreatedAt      string          `json:"created_at"`
}
