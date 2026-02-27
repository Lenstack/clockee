package dto

type AddBookingPageServiceRequest struct {
	ServiceId string `json:"service_id"`
}

type AddBookingPageServiceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
