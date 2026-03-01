package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetAppointmentAttendeesRequest struct {
	shared.PageRequest
}

type GetAppointmentAttendeesResponse struct {
	Code                 int                             `json:"code"`
	Message              string                          `json:"message"`
	AppointmentAttendees []*entities.AppointmentAttendee `json:"appointment_attendees"`
	shared.PageResponse
}
