package dto

import "encore.app/server/scheduling/entities"

type GetAppointmentsResponse struct {
	Code         int                   `json:"code"`
	Message      string                `json:"message"`
	Appointments *entities.Appointment `json:"appointments"`
}
