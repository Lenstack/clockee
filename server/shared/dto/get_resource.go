package dto

import "encore.app/server/shared/entities"

type GetResourceRequest struct {
}

type GetResourceResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Resource *entities.Resource `json:"resource"`
}
