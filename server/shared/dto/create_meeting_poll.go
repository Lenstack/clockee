package dto

import (
	"time"

	"encore.app/server/shared/entities"
)

type CreateMeetingPollRequest struct {
	Title           string     `json:"title"`
	Description     *string    `json:"description"`
	Deadline        *time.Time `json:"deadline"`
	DurationMinutes *int       `json:"duration_minutes"`
	Location        *string    `json:"location"`
	MeetingLink     *string    `json:"meeting_link"`
}

type CreateMeetingPollResponse struct {
	Code        int                   `json:"code"`
	Message     string                `json:"message"`
	MeetingPoll *entities.MeetingPoll `json:"meeting_poll"`
}
