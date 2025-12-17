package dto

import "encore.app/server/shared/entities"

type GetAppointmentsRequest struct {
	OrganizationId string `query:"organization_id"`
	StaffId        string `query:"staff_id"`
	CustomerId     string `query:"customer_id"`
	ServiceId      string `query:"service_id"`
	Status         string `query:"status"`
	StartDate      string `query:"start_date"`
	EndDate        string `query:"end_date"`
}

type GetAppointmentsResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Appointments []entities.Appointment `json:"appointments"`
}
