package dto

import "encore.app/server/shared/entities"

type GetIntegrationRequest struct {
}

type GetIntegrationResponse struct {
	Code        int                   `json:"code"`
	Message     string                `json:"message"`
	Integration *entities.Integration `json:"integration"`
}
