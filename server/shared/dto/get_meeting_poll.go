package dto

import (
	"encore.app/server/shared/entities"
)

type GetMeetingPollRequest struct {
}

type GetMeetingPollResponse struct {
	Code        int                   `json:"code"`
	Message     string                `json:"message"`
	MeetingPoll *entities.MeetingPoll `json:"meeting_poll"`
}
