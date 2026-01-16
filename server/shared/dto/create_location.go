package dto

import "encore.app/server/shared/entities"

type CreateLocationRequest struct {
}

type CreateLocationResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Location *entities.Location `json:"location"`
}
