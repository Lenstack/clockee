package dto

type CreateFormSubmissionRequest struct {
	OrganizationId string  `json:"organization_id" validate:"required,uuid"`
	FormId         string  `json:"form_id"`
	AppointmentId  *string `json:"appointment_id"`
	CustomerId     *string `json:"customer_id"`
	Responses      *string `json:"responses"`
}

type CreateFormSubmissionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
