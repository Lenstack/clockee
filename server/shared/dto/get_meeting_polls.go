package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetMeetingPollsRequest struct {
	shared.PageRequest
}

type GetMeetingPollsResponse struct {
	Code         int                     `json:"code"`
	Message      string                  `json:"message"`
	MeetingPolls []*entities.MeetingPoll `json:"meeting_polls"`
	shared.PageResponse
}
