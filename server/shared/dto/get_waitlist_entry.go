package dto

type GetWaitlistEntryRequest struct {
}

type GetWaitlistEntryResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
