package dto

import "encore.app/server/scheduling/entities"

type GetAppointmentsParams struct {
	Limit  int `query:"limit"`
	Offset int `query:"offset"`
}

type GetAppointmentsResponse struct {
	Code         int                     `json:"code"`
	Message      string                  `json:"message"`
	Appointments []*entities.Appointment `json:"appointments"`
}
