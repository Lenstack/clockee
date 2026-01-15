package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetMeetingPollOptionsRequest struct {
	shared.PageRequest
}

type GetMeetingPollOptionsResponse struct {
	Code        int                           `json:"code"`
	Message     string                        `json:"message"`
	PollOptions []*entities.MeetingPollOption `json:"poll_options"`
	shared.PageResponse
}
