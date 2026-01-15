package dto

type UpdateCustomerRequest struct {
}

type UpdateCustomerResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
