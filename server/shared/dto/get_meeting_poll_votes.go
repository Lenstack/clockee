package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetMeetingPollVotesRequest struct {
	shared.PageRequest
}

type GetMeetingPollVotesResponse struct {
	Code             int                  `json:"code"`
	Message          string               `json:"message"`
	MeetingPollVotes []*entities.PollVote `json:"meeting_poll_votes"`
	shared.PageResponse
}
