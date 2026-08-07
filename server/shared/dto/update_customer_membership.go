package dto

type UpdateCustomerMembershipRequest struct {
	Status       *string `json:"status,omitempty" validate:"omitempty,oneof=active paused cancelled expired pending"`
	CancelReason *string `json:"cancel_reason,omitempty"`
}

type UpdateCustomerMembershipResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
