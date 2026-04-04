package dto

import "encore.app/server/shared"

type GetCustomerMembershipsRequest struct {
	shared.PageRequest
	OrganizationId string `query:"organization_id" json:"organization_id,omitempty"`
	CustomerId     string `query:"customer_id" json:"customer_id,omitempty"`
	Status         string `query:"status" json:"status,omitempty"`
}

type GetCustomerMembershipsResponse struct {
	Code                int                           `json:"code"`
	Message             string                        `json:"message"`
	CustomerMemberships []*CustomerMembershipResponse `json:"customer_memberships"`
	Pagination          shared.PageResponse           `json:"pagination"`
}
