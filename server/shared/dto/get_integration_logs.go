package dto

import "encore.app/server/shared/entities"

type GetIntegrationLogsRequest struct {
}

type GetIntegrationLogsResponse struct {
	Code            int                        `json:"code"`
	Message         string                     `json:"message"`
	IntegrationLogs []*entities.IntegrationLog `json:"integration_logs"`
}
