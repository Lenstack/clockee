package dto

import "time"

type UpdateMeetingPollRequest struct {
	Title           string     `json:"title"`
	Description     *string    `json:"description"`
	Deadline        *time.Time `json:"deadline"`
	DurationMinutes *int       `json:"duration_minutes"`
	Location        *string    `json:"location"`
	MeetingLink     *string    `json:"meeting_link"`
}

type UpdateMeetingPollResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
