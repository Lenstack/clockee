package dto

type AddAppointmentAttendeeRequest struct {
}

type AddAppointmentAttendeeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
