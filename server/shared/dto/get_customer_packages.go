package dto

import "encore.app/server/shared"

type GetCustomerPackagesRequest struct {
	shared.PageRequest
	OrganizationId string `query:"organization_id" json:"organization_id,omitempty"`
	CustomerId     string `query:"customer_id" json:"customer_id,omitempty"`
	Status         string `query:"status" json:"status,omitempty"`
}

type GetCustomerPackagesResponse struct {
	Code             int                        `json:"code"`
	Message          string                     `json:"message"`
	CustomerPackages []*CustomerPackageResponse `json:"customer_packages"`
	Pagination       shared.PageResponse        `json:"pagination"`
}
