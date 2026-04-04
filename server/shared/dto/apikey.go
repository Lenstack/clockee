package dto

import "time"

// CreateAPIKeyRequest request to create an API key
type CreateAPIKeyRequest struct {
	Name        string   `json:"name" validate:"required"`
	Permissions []string `json:"permissions"`
	ExpiresAt   *string  `json:"expires_at,omitempty"`
}

// CreateAPIKeyResponse response with the created API key (key shown only once)
type CreateAPIKeyResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Key     string `json:"key"` // Only shown once!
	Name    string `json:"name"`
	Prefix  string `json:"prefix"`
}

// GetAPIKeysResponse response with list of API keys
type GetAPIKeysResponse struct {
	Code    int           `json:"code"`
	Message string        `json:"message"`
	APIKeys []*APIKeyItem `json:"api_keys"`
}

// APIKeyItem represents an API key without the raw key
type APIKeyItem struct {
	ID          string     `json:"id"`
	Name        string     `json:"name"`
	Prefix      string     `json:"prefix"`
	Permissions []string   `json:"permissions"`
	LastUsedAt  *time.Time `json:"last_used_at,omitempty"`
	ExpiresAt   *time.Time `json:"expires_at,omitempty"`
	CreatedAt   *time.Time `json:"created_at,omitempty"`
}

// RevokeAPIKeyResponse response for revoking an API key
type RevokeAPIKeyResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
