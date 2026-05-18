package dto

import "encore.app/server/shared/entities"

type CreateIntegrationRequest struct {
	OrganizationId  string  `json:"organization_id" validate:"required,uuid"`
	UserScopedId    *string `json:"user_scoped_id,omitempty"`
	IntegrationType string  `json:"integration_type" validate:"required"`
	ProviderName    string  `json:"provider_name" validate:"required"`
	ExternalId      string  `json:"external_id" validate:"required"`
	ExternalName    *string `json:"external_name,omitempty"`
	AccessToken     *string `json:"access_token,omitempty"`  // encrypted at rest
	RefreshToken    *string `json:"refresh_token,omitempty"` // encrypted at rest
	TokenExpiresAt  *string `json:"token_expires_at,omitempty"`
	Scope           *string `json:"scope,omitempty"`
	SyncDirection   *string `json:"sync_direction,omitempty"`
	SyncEnabled     *bool   `json:"sync_enabled,omitempty"`
	AIEnabled       *bool   `json:"ai_enabled,omitempty"`
	Config          *string `json:"config,omitempty"`
	Metadata        *string `json:"metadata,omitempty"`
}

type CreateIntegrationResponse struct {
	Code        int                   `json:"code"`
	Message     string                `json:"message"`
	Integration *entities.Integration `json:"integration,omitempty"`
}
