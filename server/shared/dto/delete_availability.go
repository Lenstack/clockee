package dto

type DeleteAvailabilityRequest struct {
}

type DeleteAvailabilityResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
