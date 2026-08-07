package entities

import (
	"encoding/json"
	"time"
)

// Integration represents a third-party integration connected to an organization.
// Tokens are encrypted at the application layer and never exposed via the API.
type Integration struct {
	Id              string          `json:"id"`
	OrganizationId  string          `json:"organization_id"`
	UserScopedId    *string         `json:"user_scoped_id,omitempty"`
	IntegrationType string          `json:"integration_type"`
	ProviderName    string          `json:"provider_name"`
	ExternalId      string          `json:"external_id"`
	ExternalName    *string         `json:"external_name,omitempty"`
	SyncDirection   string          `json:"sync_direction"`
	SyncStatus      string          `json:"sync_status"`
	SyncEnabled     bool            `json:"sync_enabled"`
	LastSyncAt      *time.Time      `json:"last_sync_at,omitempty"`
	LastError       *string         `json:"last_error,omitempty"`
	AIEnabled       bool            `json:"ai_enabled"`
	WebhookVerified bool            `json:"webhook_verified"`
	IsActive        bool            `json:"is_active"`
	Config          json.RawMessage `json:"config"`
	Metadata        json.RawMessage `json:"metadata"`
	CreatedAt       time.Time       `json:"created_at"`
	UpdatedAt       time.Time       `json:"updated_at"`
	DeletedAt       *time.Time      `json:"deleted_at,omitempty"`
}
