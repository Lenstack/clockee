package dto

import (
	"encoding/json"

	"encore.app/server/shared/entities"
)

type CreateResourceRequest struct {
	OrganizationId string          `json:"organization_id"`
	Name           string          `json:"name"`
	Type           string          `json:"type"`
	Description    string          `json:"description,omitempty"`
	Capacity       int             `json:"capacity,omitempty"`
	Location       string          `json:"location,omitempty"`
	IsActive       bool            `json:"is_active"`
	Metadata       json.RawMessage `json:"metadata,omitempty"`
}

type CreateResourceResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Resource *entities.Resource `json:"resource"`
}
