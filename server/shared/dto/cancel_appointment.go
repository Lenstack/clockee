package dto

type CancelAppointmentRequest struct {
	Reason string `json:"reason"`
}

type CancelAppointmentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
