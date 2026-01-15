package dto

import "encore.app/server/shared/entities"

type GetAppointmentHistoryRequest struct {
}

type GetAppointmentHistoryResponse struct {
	Code               int                            `json:"code"`
	Message            string                         `json:"message"`
	AppointmentHistory []*entities.AppointmentHistory `json:"appointment_history"`
}
