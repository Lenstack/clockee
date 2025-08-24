package dto

type UpdateAppointmentRequest struct {
	Title     string `json:"title"`
	StartTime string `json:"start_time"`
	EndTime   string `json:"end_time"`
}

type UpdateAppointmentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
