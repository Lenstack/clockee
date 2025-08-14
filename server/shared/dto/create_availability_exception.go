package dto

import "time"

type CreateAvailabilityExceptionRequest struct {
	Start time.Time `json:"start"`
	End   time.Time `json:"end"`
}

type CreateAvailabilityExceptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
