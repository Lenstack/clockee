package dto

import "time"

type CreateAvailabilityRequest struct {
	Start time.Time `json:"start"`
	End   time.Time `json:"end"`
}

type CreateAvailabilityResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
