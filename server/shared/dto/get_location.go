package dto

import (
	"encore.app/server/shared/entities"
)

type GetLocationRequest struct {
}

type GetLocationResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Location *entities.Location `json:"location"`
}
