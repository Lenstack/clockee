package dto

import "encore.app/server/shared"

type GetCustomerMembershipsRequest struct {
	shared.PageRequest
	CustomerId string `query:"customer_id"`
	Status     string `query:"status"`
}

type GetCustomerMembershipsResponse struct {
	Code                int                        `json:"code"`
	Message             string                     `json:"message"`
	CustomerMemberships []*CustomerMembershipResponse `json:"customer_memberships"`
	Pagination          shared.PageResponse         `json:"pagination"`
}
