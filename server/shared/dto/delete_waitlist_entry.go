package dto

type DeleteWaitlistEntryRequest struct {
}

type DeleteWaitlistEntryResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
