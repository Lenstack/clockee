package dto

type UpdateAvailabilityRequest struct {
	StartTime string `json:"start_time"`
	EndTime   string `json:"end_time"`
}

type UpdateAvailabilityResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
