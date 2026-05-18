package dto

type UpdateIntegrationRequest struct {
	ExternalName    *string `json:"external_name,omitempty"`
	AccessToken     *string `json:"access_token,omitempty"`  // encrypted at rest
	RefreshToken    *string `json:"refresh_token,omitempty"` // encrypted at rest
	TokenExpiresAt  *string `json:"token_expires_at,omitempty"`
	Scope           *string `json:"scope,omitempty"`
	SyncDirection   *string `json:"sync_direction,omitempty"`
	SyncEnabled     *bool   `json:"sync_enabled,omitempty"`
	AIEnabled       *bool   `json:"ai_enabled,omitempty"`
	IsActive        *bool   `json:"is_active,omitempty"`
	Config          *string `json:"config,omitempty"`
	Metadata        *string `json:"metadata,omitempty"`
}

type UpdateIntegrationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
