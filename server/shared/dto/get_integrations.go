package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetIntegrationsRequest struct {
	shared.PageRequest
	IntegrationType string `json:"integration_type,omitempty" query:"integration_type"`
	ProviderName    string `json:"provider_name,omitempty" query:"provider_name"`
	IsActive        string `json:"is_active,omitempty" query:"is_active"`
	SyncStatus      string `json:"sync_status,omitempty" query:"sync_status"`
}

type GetIntegrationsResponse struct {
	Code         int                     `json:"code"`
	Message      string                  `json:"message"`
	Integrations []*entities.Integration `json:"integrations"`
	shared.PageResponse
}
