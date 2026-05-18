package entities

import (
	"encoding/json"
	"time"
)

// IntegrationLog tracks sync operations for an integration.
type IntegrationLog struct {
	Id            string           `json:"id"`
	IntegrationId string           `json:"integration_id"`
	SyncType      string           `json:"sync_type"`       // import, export, delete, update, full
	EventCount    int              `json:"event_count"`
	SuccessCount  int              `json:"success_count"`
	ErrorCount    int              `json:"error_count"`
	Errors        json.RawMessage  `json:"errors,omitempty"`
	StartedAt     time.Time        `json:"started_at"`
	CompletedAt   *time.Time       `json:"completed_at,omitempty"`
	CreatedAt     time.Time        `json:"created_at"`
}
