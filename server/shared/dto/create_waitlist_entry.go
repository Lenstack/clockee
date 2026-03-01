package dto

type CreateWaitlistEntryRequest struct {
	CustomerId string  `json:"customer_id"`
	Notes      *string `json:"notes"`
}

type CreateWaitlistEntryResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
