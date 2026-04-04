package dto

type CancelScheduleRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type CancelScheduleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
