package dto

import "time"

// GetAPIKeysRequest - list API keys (no params needed)
type GetAPIKeysRequest struct{}

// GetAPIKeysResponse - response with list of API keys
type GetAPIKeysResponse struct {
	Code    int           `json:"code"`
	Message string        `json:"message"`
	APIKeys []*APIKeyItem `json:"api_keys"`
}

// OrgAPIKeyItem - API key item for list response (without raw key)
type APIKeyItem struct {
	ID          string     `json:"id"`
	Name        string     `json:"name"`
	Prefix      string     `json:"prefix"`
	Permissions []string   `json:"permissions"`
	LastUsedAt  *time.Time `json:"last_used_at,omitempty"`
	ExpiresAt   *time.Time `json:"expires_at,omitempty"`
	CreatedAt   *time.Time `json:"created_at,omitempty"`
}
