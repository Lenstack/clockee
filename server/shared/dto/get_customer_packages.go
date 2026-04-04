package dto

import "encore.app/server/shared"

type GetCustomerPackagesRequest struct {
	shared.PageRequest
	CustomerId string `query:"customer_id"`
	Status     string `query:"status"`
}

type GetCustomerPackagesResponse struct {
	Code             int                     `json:"code"`
	Message          string                  `json:"message"`
	CustomerPackages []*CustomerPackageResponse `json:"customer_packages"`
	Pagination       shared.PageResponse      `json:"pagination"`
}
