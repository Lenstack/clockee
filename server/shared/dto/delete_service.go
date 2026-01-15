package dto

type DeleteServiceRequest struct {
}

type DeleteServiceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
