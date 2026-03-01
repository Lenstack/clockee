package dto

type AddMeetingPollParticipantRequest struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

type AddMeetingPollParticipantResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
