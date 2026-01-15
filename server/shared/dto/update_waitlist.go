package dto

type UpdateWaitlistRequest struct {
}

type UpdateWaitlistResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
