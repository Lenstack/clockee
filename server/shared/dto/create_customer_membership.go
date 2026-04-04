package dto

type CreateCustomerMembershipRequest struct {
	OrganizationId string `json:"organization_id" validate:"omitempty,uuid"`
	CustomerId     string `json:"customer_id" validate:"omitempty,uuid"`
	MembershipId   string `json:"membership_id" validate:"required,uuid"`
}

type CreateCustomerMembershipResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
