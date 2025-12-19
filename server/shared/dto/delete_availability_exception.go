package dto

type DeleteAvailabilityExceptionRequest struct {
}

type DeleteAvailabilityExceptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
