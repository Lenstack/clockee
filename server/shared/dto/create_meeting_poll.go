package dto

type CreateMeetingPollRequest struct {
}

type CreateMeetingPollResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
