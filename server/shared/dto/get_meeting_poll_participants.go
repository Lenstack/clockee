package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetMeetingPollParticipantsRequest struct {
	shared.PageRequest
}

type GetMeetingPollParticipantsResponse struct {
	Code                    int                                `json:"code"`
	Message                 string                             `json:"message"`
	MeetingPollParticipants []*entities.MeetingPollParticipant `json:"meeting_poll_participants"`
	shared.PageResponse
}
