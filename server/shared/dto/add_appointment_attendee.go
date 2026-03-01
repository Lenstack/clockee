package dto

type AddAppointmentAttendeeRequest struct {
	CustomerId string  `json:"customer_id"`
	Status     *string `json:"status"`
	Notes      *string `json:"notes"`
}

type AddAppointmentAttendeeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
