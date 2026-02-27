package dto

import "encore.app/server/shared/entities"

type GetAppointmentRequest struct {
	OrganizationId string `json:"organization_id"`
}

type GetAppointmentResponse struct {
	Code        int                   `json:"code"`
	Message     string                `json:"message"`
	Appointment *entities.Appointment `json:"appointment,omitempty"`
}
