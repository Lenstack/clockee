package dto

import "time"

type CreateMeetingPollOptionRequest struct {
	StartTime time.Time `json:"start_time"`
	EndTime   time.Time `json:"end_time"`
}

type CreateMeetingPollOptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
