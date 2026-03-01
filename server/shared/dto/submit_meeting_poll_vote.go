package dto

type SubmitMeetingPollVoteRequest struct {
	OptionId         string `json:"option_id"`
	ParticipantEmail string `json:"participant_email"`
}

type SubmitMeetingPollVoteResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
