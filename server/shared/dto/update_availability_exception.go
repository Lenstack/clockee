package dto

type UpdateAvailabilityExceptionRequest struct {
	Date        string  `json:"date"`
	IsAvailable bool    `json:"is_available"`
	StartTime   *string `json:"start_time"`
	EndTime     *string `json:"end_time"`
	Reason      *string `json:"reason"`
}

type UpdateAvailabilityExceptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
