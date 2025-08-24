package dto

import "encore.app/server/shared/entities"

type CreateResourceRequest struct {
	OrganizationID string `json:"organization_id"`
	Name           string `json:"name"`
	Type           string `json:"type"`
	Location       string `json:"location"`
}

type CreateResourceResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Resource *entities.Resource `json:"resource"`
}
