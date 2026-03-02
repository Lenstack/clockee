package dto

type UpdateWaitlistEntryRequest struct {
}

type UpdateWaitlistEntryResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
