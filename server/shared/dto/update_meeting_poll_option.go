package dto

import "time"

type UpdateMeetingPollOptionRequest struct {
	StartTime time.Time `json:"start_time"`
	EndTime   time.Time `json:"end_time"`
}

type UpdateMeetingPollOptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
