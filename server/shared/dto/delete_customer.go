package dto

type DeleteCustomerRequest struct {
}

type DeleteCustomerResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
