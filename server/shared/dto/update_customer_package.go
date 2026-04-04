package dto

type UpdateCustomerPackageRequest struct {
	Status        *string `json:"status,omitempty" validate:"omitempty,oneof=active expired cancelled completed paused exhausted"`
	Notes         *string `json:"notes,omitempty"`
}

type UpdateCustomerPackageResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
