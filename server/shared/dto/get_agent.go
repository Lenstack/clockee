package dto

import "encore.app/server/shared/entities"

type GetAgentRequest struct {
}

type GetAgentResponse struct {
	Code    int             `json:"code"`
	Message string          `json:"message"`
	Agent   *entities.Agent `json:"agent,omitempty"`
}
