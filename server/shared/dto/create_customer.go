package dto

type CreateCustomerRequest struct {
}

type CreateCustomerResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
