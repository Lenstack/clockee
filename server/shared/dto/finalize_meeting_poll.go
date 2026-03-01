package dto

type FinalizeMeetingPollRequest struct {
	OptionId string `json:"option_id"`
}

type FinalizeMeetingPollResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
