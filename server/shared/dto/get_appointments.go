package dto

import "encore.app/server/shared/entities"

type GetAppointmentsRequest struct {
}

type GetAppointmentsResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Appointments []entities.Appointment `json:"appointments"`
}
