package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetCustomersRequest struct {
	OrganizationId string `query:"organizationId" json:"organizationId"`
	Page           int    `query:"page" json:"page"`
	Limit          int    `query:"limit" json:"limit"`
}

type GetCustomersResponse struct {
	Code       int                  `json:"code"`
	Message    string               `json:"message"`
	Customers  []*entities.Customer `json:"customers"`
	Pagination shared.PageResponse  `json:"pagination"`
}
