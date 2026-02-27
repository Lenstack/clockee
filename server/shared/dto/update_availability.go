package dto

type UpdateAvailabilityRequest struct {
	StartTime   string `json:"start_time"`
	EndTime     string `json:"end_time"`
	IsAvailable bool   `json:"is_available"`
}

type UpdateAvailabilityResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
