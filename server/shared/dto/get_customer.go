package dto

import (
	"encore.app/server/shared/entities"
)

type GetCustomerRequest struct {
}

type GetCustomerResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Customer *entities.Customer `json:"customer"`
}
