package dto

type DeleteWaitlistRequest struct {
}

type DeleteWaitlistResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
