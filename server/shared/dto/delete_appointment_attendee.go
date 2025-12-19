package dto

type DeleteAppointmentAttendeeRequest struct {
}

type DeleteAppointmentAttendeeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
