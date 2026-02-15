package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetCustomersRequest struct {
	shared.PageRequest
}

type GetCustomersResponse struct {
	Code       int                  `json:"code"`
	Message    string               `json:"message"`
	Customers  []*entities.Customer `json:"customers"`
	Pagination shared.PageResponse  `json:"pagination"`
}
