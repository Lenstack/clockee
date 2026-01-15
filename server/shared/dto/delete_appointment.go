package dto

type DeleteAppointmentRequest struct {
}

type DeleteAppointmentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
