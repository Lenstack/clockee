package dto

type UpdateAvailabilityExceptionRequest struct {
}

type UpdateAvailabilityExceptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
