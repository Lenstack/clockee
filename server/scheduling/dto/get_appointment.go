package dto

import "encore.app/server/scheduling/entities"

type GetAppointmentResponse struct {
	Code        int                   `json:"code"`
	Message     string                `json:"message"`
	Appointment *entities.Appointment `json:"appointments"`
}
