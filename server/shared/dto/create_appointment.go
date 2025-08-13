package dto

type CreateAppointmentRequest struct {
	Title     string `json:"title"`
	StartTime string `json:"start_time"`
	EndTime   string `json:"end_time"`
}

type CreateAppointmentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
