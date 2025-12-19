package dto

type CreateBookingPageRequest struct {
}

type CreateBookingPageResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
