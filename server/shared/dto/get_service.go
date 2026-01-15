package dto

import "encore.app/server/shared/entities"

type GetServiceRequest struct {
}

type GetServiceResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Service *entities.Service `json:"service"`
}
