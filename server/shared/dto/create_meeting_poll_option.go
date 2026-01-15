package dto

import "encore.app/server/shared/entities"

type CreateMeetingPollOptionRequest struct {
}

type CreateMeetingPollOptionResponse struct {
	Code              int                         `json:"code"`
	Message           string                      `json:"message"`
	MeetingPollOption *entities.MeetingPollOption `json:"meeting_poll_option"`
}
